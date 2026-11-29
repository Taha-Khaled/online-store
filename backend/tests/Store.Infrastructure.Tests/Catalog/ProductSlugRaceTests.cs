using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Shouldly;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Products.Requests;
using Store.Application.Products.Services;
using Store.Application.Products.Validators;
using Store.Domain.Entities;
using Store.Infrastructure.Persistence;
using Store.Infrastructure.Tests.Fixtures;

namespace Store.Infrastructure.Tests.Catalog;

/// <summary>
/// 004 research R3: a product create that loses the race for a slug (another product with the same
/// slug is saved between the check and the save) returns 409, never a database error.
/// </summary>
public class ProductSlugRaceTests : IAsyncLifetime
{
    private readonly TestDatabase _db = new();
    private readonly FixedTimeProvider _time = new(Seeders.SeedTime);
    private int _tShirtsId;

    public async Task InitializeAsync()
    {
        await using var context = _db.CreateContext();
        await context.Database.MigrateAsync();
        await Seeders.CreateDatabaseSeeder(context, Seeders.DefaultOptions()).SeedAsync();
        _tShirtsId = await context.Categories.Where(category => category.Slug == "men-t-shirts").Select(category => category.Id).SingleAsync();
    }

    public Task DisposeAsync() => _db.DisposeAsync();

    [Fact]
    public async Task SlugTakenBetweenCheckAndSave_ThrowsSlugAlreadyExists()
    {
        await using var context = CreateContext(new InsertSameSlugFirst(_db, _tShirtsId, "race-hoodie"));

        var error = await Should.ThrowAsync<ConflictException>(() => CreateService(context).CreateAsync(Request("Race Hoodie")));

        error.Code.ShouldBe(ErrorCodes.SlugAlreadyExists);
        await using var check = _db.CreateContext();
        (await check.Products.SingleAsync(product => product.Slug == "race-hoodie")).Name.ShouldBe("Race Winner");
    }

    [Fact]
    public async Task OtherSaveFailure_IsRethrown()
    {
        await using var context = CreateContext(new FailProductSave());

        await Should.ThrowAsync<DbUpdateException>(() => CreateService(context).CreateAsync(Request("Failing Hoodie")));
    }

    private SaveProductRequest Request(string name) => new(name, null, "Race test", 500m, _tShirtsId, false);

    private AppDbContext CreateContext(IInterceptor interceptor) =>
        new(new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(_db.ConnectionString)
            .AddInterceptors(interceptor)
            .Options);

    private AdminProductService CreateService(AppDbContext context) =>
        new(
            context,
            new SaveProductRequestValidator(),
            new SetProductStatusRequestValidator(),
            new AdminProductListQueryValidator(),
            Options.Create(new ShopOptions()),
            _time,
            NullLogger<AdminProductService>.Instance);

    private static bool AddsProduct(DbContextEventData eventData) =>
        eventData.Context is { } context
        && context.ChangeTracker.Entries<Product>().Any(entry => entry.State == EntityState.Added);

    /// <summary>Saves a product with the same slug through another context right before the service's save.</summary>
    private sealed class InsertSameSlugFirst(TestDatabase db, int categoryId, string slug) : SaveChangesInterceptor
    {
        private bool _inserted;

        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            if (_inserted || !AddsProduct(eventData))
            {
                return result;
            }

            _inserted = true;
            await using var other = db.CreateContext();
            other.Products.Add(Product.Create(categoryId, "Race Winner", slug, string.Empty, 100m, false, DateTime.UtcNow));
            await other.SaveChangesAsync(cancellationToken);
            return result;
        }
    }

    /// <summary>A save failure that has nothing to do with the slug.</summary>
    private sealed class FailProductSave : SaveChangesInterceptor
    {
        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default) =>
            AddsProduct(eventData)
                ? throw new DbUpdateException("Simulated failure unrelated to the slug.")
                : ValueTask.FromResult(result);
    }
}
