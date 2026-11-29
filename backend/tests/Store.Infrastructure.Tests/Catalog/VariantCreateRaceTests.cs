using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging.Abstractions;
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
/// 004 research R7: a variant create that loses the race for its color and size (the same variant
/// is saved between the check and the save) returns 409, never a database error.
/// </summary>
public class VariantCreateRaceTests : IAsyncLifetime
{
    private readonly TestDatabase _db = new();
    private int _productId;
    private int _redId;
    private int _mId;

    public async Task InitializeAsync()
    {
        await using var context = _db.CreateContext();
        await context.Database.MigrateAsync();
        await Seeders.CreateDatabaseSeeder(context, Seeders.DefaultOptions()).SeedAsync();
        _productId = await context.Products.Where(product => product.Slug == "classic-cotton-t-shirt").Select(product => product.Id).SingleAsync();
        _redId = await context.Colors.Where(color => color.Name == "Red").Select(color => color.Id).SingleAsync();
        _mId = await context.Sizes.Where(size => size.Name == "M").Select(size => size.Id).SingleAsync();
    }

    public Task DisposeAsync() => _db.DisposeAsync();

    [Fact]
    public async Task SameVariantSavedBetweenCheckAndSave_ThrowsVariantAlreadyExists()
    {
        await using var context = CreateContext(new InsertSameVariantFirst(_db, _productId, _redId, _mId));

        var error = await Should.ThrowAsync<ConflictException>(() => CreateService(context).CreateAsync(_productId, Request()));

        error.Code.ShouldBe(ErrorCodes.VariantAlreadyExists);
        await using var check = _db.CreateContext();
        (await check.ProductVariants.SingleAsync(variant => variant.ProductId == _productId && variant.ColorId == _redId && variant.SizeId == _mId))
            .Sku.ShouldBe("RACE-WINNER");
    }

    [Fact]
    public async Task OtherSaveFailure_IsRethrown()
    {
        await using var context = CreateContext(new FailVariantSave());

        await Should.ThrowAsync<DbUpdateException>(() => CreateService(context).CreateAsync(_productId, Request()));
    }

    private CreateVariantRequest Request() => new(_redId, _mId, 5);

    private AppDbContext CreateContext(IInterceptor interceptor) =>
        new(new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(_db.ConnectionString)
            .AddInterceptors(interceptor)
            .Options);

    private static AdminVariantService CreateService(AppDbContext context) =>
        new(context, new CreateVariantRequestValidator(), new UpdateVariantStockRequestValidator(), NullLogger<AdminVariantService>.Instance);

    private static bool AddsVariant(DbContextEventData eventData) =>
        eventData.Context is { } context
        && context.ChangeTracker.Entries<ProductVariant>().Any(entry => entry.State == EntityState.Added);

    /// <summary>Saves the same product, color and size through another context right before the service's save.</summary>
    private sealed class InsertSameVariantFirst(TestDatabase db, int productId, int colorId, int sizeId) : SaveChangesInterceptor
    {
        private bool _inserted;

        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            if (_inserted || !AddsVariant(eventData))
            {
                return result;
            }

            _inserted = true;
            await using var other = db.CreateContext();
            other.ProductVariants.Add(new ProductVariant(productId, colorId, sizeId, "RACE-WINNER", 1));
            await other.SaveChangesAsync(cancellationToken);
            return result;
        }
    }

    /// <summary>A save failure that has nothing to do with a duplicate variant.</summary>
    private sealed class FailVariantSave : SaveChangesInterceptor
    {
        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default) =>
            AddsVariant(eventData)
                ? throw new DbUpdateException("Simulated failure unrelated to the variant.")
                : ValueTask.FromResult(result);
    }
}
