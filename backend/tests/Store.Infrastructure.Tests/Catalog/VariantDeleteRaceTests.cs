using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging;
using Shouldly;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Products.Services;
using Store.Application.Products.Validators;
using Store.Domain;
using Store.Domain.Entities;
using Store.Infrastructure.Persistence;
using Store.Infrastructure.Seeding.Data;
using Store.Infrastructure.Tests.Fixtures;

namespace Store.Infrastructure.Tests.Catalog;

/// <summary>
/// Research R8 steps 6–7: changes committed between the admin's read and the delete. A new order
/// line → 409 <c>variantInUse</c>; a stock change → the next attempt deletes; a delete elsewhere →
/// 404; the stock changing before every attempt → 409 <c>stockChanged</c>. Never an unhandled error
/// (spec SC-003).
/// </summary>
public sealed class VariantDeleteRaceTests : IAsyncLifetime
{
    private const string Sku = "MTS-001-BLK-M";

    private readonly TestDatabase _db = new();
    private readonly ListLogger<AdminVariantService> _logger = new();
    private int _variantId;
    private int _customerId;

    public async Task InitializeAsync()
    {
        await using var context = _db.CreateContext();
        await context.Database.MigrateAsync();
        await Seeders.CreateDatabaseSeeder(context, Seeders.DefaultOptions()).SeedAsync();
        _variantId = await context.ProductVariants.Where(variant => variant.Sku == Sku).Select(variant => variant.Id).SingleAsync();
        _customerId = await context.Users.Where(user => user.Email == AccountSeedData.DemoCustomerEmail).Select(user => user.Id).SingleAsync();
    }

    public Task DisposeAsync() => _db.DisposeAsync();

    [Fact]
    public async Task OrderLineAddedBeforeTheDelete_Returns409VariantInUse_AndTheVariantStays()
    {
        var interceptor = new BeforeVariantDelete(_db, InsertOrderLineAsync);
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<ConflictException>(() => CreateService(context).DeleteAsync(_variantId));

        error.Code.ShouldBe(ErrorCodes.VariantInUse);
        interceptor.Fired.ShouldBe(1);
        (await VariantExistsAsync()).ShouldBeTrue();
    }

    [Fact]
    public async Task CheckoutBetweenReadAndDelete_OrderLineAndStockDeduction_Returns409VariantInUse()
    {
        var interceptor = new BeforeVariantDelete(_db, async other =>
        {
            await other.ProductVariants.Where(variant => variant.Id == _variantId)
                .ExecuteUpdateAsync(setters => setters.SetProperty(variant => variant.Stock, variant => variant.Stock + 1));
            return await InsertOrderLineAsync(other);
        });
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<ConflictException>(() => CreateService(context).DeleteAsync(_variantId));

        error.Code.ShouldBe(ErrorCodes.VariantInUse);
        (await VariantExistsAsync()).ShouldBeTrue();
    }

    [Fact]
    public async Task StockSavedBetweenReadAndDelete_TheNextAttemptDeletes()
    {
        var interceptor = new BeforeVariantDelete(_db, AddOneToStock);
        await using var context = CreateContext(interceptor);

        await CreateService(context).DeleteAsync(_variantId);

        interceptor.Fired.ShouldBe(1);
        (await VariantExistsAsync()).ShouldBeFalse();
        _logger.Entries.ShouldContain(entry => entry.Message.StartsWith($"Variant {_variantId} of product"));
    }

    [Fact]
    public async Task VariantDeletedBetweenReadAndDelete_Returns404()
    {
        var interceptor = new BeforeVariantDelete(_db, other =>
            other.ProductVariants.Where(variant => variant.Id == _variantId).ExecuteDeleteAsync());
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<NotFoundException>(() => CreateService(context).DeleteAsync(_variantId));

        error.Code.ShouldBe(ErrorCodes.VariantNotFound);
        (await VariantExistsAsync()).ShouldBeFalse();
    }

    [Fact]
    public async Task StockChangedBeforeEveryAttempt_Returns409StockChangedWithTheCurrentStock_AndTheVariantStays()
    {
        var interceptor = new BeforeVariantDelete(_db, AddOneToStock, times: ConcurrencyRetry.MaxAttempts);
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<ConflictException>(() => CreateService(context).DeleteAsync(_variantId));

        error.Code.ShouldBe(ErrorCodes.StockChanged);
        interceptor.Fired.ShouldBe(ConcurrencyRetry.MaxAttempts);
        await using var check = _db.CreateContext();
        var current = await check.ProductVariants.SingleAsync(variant => variant.Id == _variantId);
        JsonSerializer.Serialize(error.Details).ShouldBe(
            JsonSerializer.Serialize(new { variantId = _variantId, stock = current.Stock, version = current.RowVersion }));
        _logger.Entries.ShouldContain(entry => entry.Level == LogLevel.Warning && entry.Message.Contains($"{ConcurrencyRetry.MaxAttempts} conflicting attempts"));
    }

    private Task<int> AddOneToStock(AppDbContext other) =>
        other.ProductVariants.Where(variant => variant.Id == _variantId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(variant => variant.Stock, variant => variant.Stock + 1));

    private Task<int> InsertOrderLineAsync(AppDbContext other)
    {
        var line = new OrderItem(_variantId, "Classic Cotton T-Shirt", "Black", "M", 350m, 1);
        other.Orders.Add(Order.CreatePending(
            "ORD-9001",
            _customerId,
            new ShippingDetails("Race Customer", "01000000009", "Cairo", "1 Race Street", null),
            [line],
            50m,
            Seeders.SeedTime.UtcDateTime));
        return other.SaveChangesAsync();
    }

    private async Task<bool> VariantExistsAsync()
    {
        await using var check = _db.CreateContext();
        return await check.ProductVariants.AnyAsync(variant => variant.Id == _variantId);
    }

    private AppDbContext CreateContext(IInterceptor interceptor) =>
        new(new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(_db.ConnectionString)
            .AddInterceptors(interceptor)
            .Options);

    private AdminVariantService CreateService(AppDbContext context) =>
        new(context, new CreateVariantRequestValidator(), new UpdateVariantStockRequestValidator(), _logger);

    /// <summary>Runs <c>change</c> through another context just before each of the first <c>times</c> saves that delete a variant.</summary>
    private sealed class BeforeVariantDelete(TestDatabase db, Func<AppDbContext, Task<int>> change, int times = 1) : SaveChangesInterceptor
    {
        public int Fired { get; private set; }

        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            var deletesVariant = eventData.Context?.ChangeTracker.Entries<ProductVariant>().Any(entry => entry.State == EntityState.Deleted) == true;
            if (Fired >= times || !deletesVariant)
            {
                return result;
            }

            Fired++;
            await using var other = db.CreateContext();
            await change(other);
            return result;
        }
    }
}
