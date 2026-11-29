using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Shouldly;
using Store.Application.Common.Errors;
using Store.Application.Products.Requests;
using Store.Application.Products.Services;
using Store.Application.Products.Validators;
using Store.Domain.Entities;
using Store.Infrastructure.Persistence;
using Store.Infrastructure.Tests.Fixtures;

namespace Store.Infrastructure.Tests.Catalog;

/// <summary>
/// Research R6 step 5: a sale committed after the admin's read but before the admin's save makes
/// the save fail on the rowversion. The admin gets 409 <c>stockChanged</c> with the current stock,
/// and the sold units are never overwritten.
/// </summary>
public sealed class StockUpdateRaceTests : IAsyncLifetime
{
    private const string Sku = "MTS-001-BLK-M";

    private readonly TestDatabase _db = new();
    private readonly ListLogger<AdminVariantService> _logger = new();
    private int _variantId;

    public async Task InitializeAsync()
    {
        await using var context = _db.CreateContext();
        await context.Database.MigrateAsync();
        await Seeders.CreateDatabaseSeeder(context, Seeders.DefaultOptions()).SeedAsync();
        var variants = context.ProductVariants.Where(variant => variant.Sku == Sku);
        _variantId = await variants.Select(variant => variant.Id).SingleAsync();
        await variants.ExecuteUpdateAsync(setters => setters.SetProperty(variant => variant.Stock, 10));
    }

    public Task DisposeAsync() => _db.DisposeAsync();

    [Fact]
    public async Task SaleBetweenReadAndSave_Returns409StockChanged_AndKeepsTheSale()
    {
        var (stockBefore, version) = await CurrentAsync();
        var interceptor = new ChangeVariantBeforeSave(_db, _variantId, variants =>
            variants.ExecuteUpdateAsync(setters => setters.SetProperty(variant => variant.Stock, variant => variant.Stock - 2)));
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<ConflictException>(() =>
            CreateService(context).SetStockAsync(_variantId, new UpdateVariantStockRequest(15, version)));

        error.Code.ShouldBe(ErrorCodes.StockChanged);
        interceptor.Fired.ShouldBeTrue();
        var (stockAfter, versionAfter) = await CurrentAsync();
        stockAfter.ShouldBe(stockBefore - 2);
        versionAfter.ShouldNotBe(version);
        JsonSerializer.Serialize(error.Details).ShouldBe(
            JsonSerializer.Serialize(new { variantId = _variantId, stock = stockAfter, version = versionAfter }));
    }

    [Fact]
    public async Task VariantDeletedBetweenReadAndSave_Returns404()
    {
        var (_, version) = await CurrentAsync();
        var interceptor = new ChangeVariantBeforeSave(_db, _variantId, variants => variants.ExecuteDeleteAsync());
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<NotFoundException>(() =>
            CreateService(context).SetStockAsync(_variantId, new UpdateVariantStockRequest(15, version)));

        error.Code.ShouldBe(ErrorCodes.VariantNotFound);
    }

    [Fact]
    public async Task NoConflict_SavesAndLogsTheOldAndNewStock()
    {
        var (stockBefore, version) = await CurrentAsync();
        await using var context = _db.CreateContext();

        var saved = await CreateService(context).SetStockAsync(_variantId, new UpdateVariantStockRequest(15, version));

        saved.Stock.ShouldBe(15);
        (await CurrentAsync()).Stock.ShouldBe(15);
        _logger.Entries.ShouldHaveSingleItem().Message.ShouldBe($"Stock of variant {_variantId} set from {stockBefore} to 15");
    }

    private async Task<(int Stock, byte[] Version)> CurrentAsync()
    {
        await using var check = _db.CreateContext();
        var current = await check.ProductVariants
            .Where(variant => variant.Id == _variantId)
            .Select(variant => new { variant.Stock, variant.RowVersion })
            .SingleAsync();
        return (current.Stock, current.RowVersion);
    }

    private AppDbContext CreateContext(IInterceptor interceptor) =>
        new(new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(_db.ConnectionString)
            .AddInterceptors(interceptor)
            .Options);

    private AdminVariantService CreateService(AppDbContext context) =>
        new(context, new CreateVariantRequestValidator(), new UpdateVariantStockRequestValidator(), _logger);

    /// <summary>Changes the variant through another connection just before the first save of a modified variant.</summary>
    private sealed class ChangeVariantBeforeSave(
        TestDatabase db,
        int variantId,
        Func<IQueryable<ProductVariant>, Task<int>> change) : SaveChangesInterceptor
    {
        public bool Fired { get; private set; }

        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            var savesVariant = eventData.Context?.ChangeTracker.Entries<ProductVariant>().Any(entry => entry.State == EntityState.Modified) == true;
            if (Fired || !savesVariant)
            {
                return result;
            }

            Fired = true;
            await using var other = db.CreateContext();
            await change(other.ProductVariants.Where(variant => variant.Id == variantId));
            return result;
        }
    }
}
