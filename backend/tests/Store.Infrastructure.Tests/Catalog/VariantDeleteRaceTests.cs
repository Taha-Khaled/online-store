using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging.Abstractions;
using Shouldly;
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
/// Research R8 step 6: a checkout that adds an order line for the variant after the "in use" check
/// but before the delete is sent makes the restrict foreign key refuse the delete; the re-check
/// reports 409 <c>variantInUse</c> and the variant stays.
/// </summary>
public sealed class VariantDeleteRaceTests : IAsyncLifetime
{
    private const string Sku = "MTS-001-BLK-M";

    private readonly TestDatabase _db = new();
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
        var interceptor = new BeforeVariantDelete(_db, other =>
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
        });
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<ConflictException>(() => CreateService(context).DeleteAsync(_variantId));

        error.Code.ShouldBe(ErrorCodes.VariantInUse);
        interceptor.Fired.ShouldBeTrue();
        (await VariantExistsAsync()).ShouldBeTrue();
    }

    [Fact]
    public async Task OtherSaveFailure_IsRethrown_AndTheVariantStays()
    {
        var interceptor = new BeforeVariantDelete(_db, other =>
            other.ProductVariants.Where(variant => variant.Id == _variantId)
                .ExecuteUpdateAsync(setters => setters.SetProperty(variant => variant.Stock, variant => variant.Stock + 1)));
        await using var context = CreateContext(interceptor);

        await Should.ThrowAsync<DbUpdateConcurrencyException>(() => CreateService(context).DeleteAsync(_variantId));

        (await VariantExistsAsync()).ShouldBeTrue();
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

    private static AdminVariantService CreateService(AppDbContext context) =>
        new(context, new CreateVariantRequestValidator(), new UpdateVariantStockRequestValidator(), NullLogger<AdminVariantService>.Instance);

    /// <summary>Runs <c>change</c> through another context just before the first save that deletes a variant.</summary>
    private sealed class BeforeVariantDelete(TestDatabase db, Func<AppDbContext, Task<int>> change) : SaveChangesInterceptor
    {
        public bool Fired { get; private set; }

        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            var deletesVariant = eventData.Context?.ChangeTracker.Entries<ProductVariant>().Any(entry => entry.State == EntityState.Deleted) == true;
            if (Fired || !deletesVariant)
            {
                return result;
            }

            Fired = true;
            await using var other = db.CreateContext();
            await change(other);
            return result;
        }
    }
}
