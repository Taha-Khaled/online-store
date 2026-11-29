using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging.Abstractions;
using Shouldly;
using Store.Application.Categories.Requests;
using Store.Application.Categories.Services;
using Store.Application.Categories.Validators;
using Store.Application.Common.Errors;
using Store.Domain.Entities;
using Store.Infrastructure.Persistence;
using Store.Infrastructure.Tests.Fixtures;

namespace Store.Infrastructure.Tests.Catalog;

/// <summary>
/// Research R10: concurrent changes that the pre-checks cannot see are caught by the unique slug
/// index and the restrict foreign keys, then re-checked — 409 or 404, never an unhandled error
/// (spec SC-003). Another connection makes the change just before the admin's save.
/// </summary>
public sealed class CategoryRaceTests : IAsyncLifetime
{
    private readonly TestDatabase _db = new();
    private int _menId;
    private int _tShirtsId;

    public async Task InitializeAsync()
    {
        await using var context = _db.CreateContext();
        await context.Database.MigrateAsync();
        await Seeders.CreateDatabaseSeeder(context, Seeders.DefaultOptions()).SeedAsync();
        _menId = await context.Categories.Where(category => category.Slug == "men").Select(category => category.Id).SingleAsync();
        _tShirtsId = await context.Categories.Where(category => category.Slug == "men-t-shirts").Select(category => category.Id).SingleAsync();
    }

    public Task DisposeAsync() => _db.DisposeAsync();

    [Fact]
    public async Task SameSlugSavedMeanwhile_Returns409SlugAlreadyExists()
    {
        var interceptor = new BeforeSave(_db, other =>
        {
            other.Categories.Add(new Category("Hoodies", "men-hoodies", _menId));
            return other.SaveChangesAsync();
        });
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<ConflictException>(() =>
            CreateService(context).CreateAsync(new CreateCategoryRequest("Hoodies", _menId)));

        error.Code.ShouldBe(ErrorCodes.SlugAlreadyExists);
        await using var check = _db.CreateContext();
        (await check.Categories.CountAsync(category => category.Slug == "men-hoodies")).ShouldBe(1);
    }

    [Fact]
    public async Task OtherSaveFailureOnCreate_IsRethrown()
    {
        await using var context = CreateContext(new FailSave());

        await Should.ThrowAsync<DbUpdateException>(() =>
            CreateService(context).CreateAsync(new CreateCategoryRequest("Scarves", _menId)));
    }

    [Fact]
    public async Task ProductAddedBeforeTheDelete_Returns409CategoryInUse_AndTheCategoryStays()
    {
        var empty = await AddEmptyCategoryAsync("Jackets", "men-jackets");
        var interceptor = new BeforeSave(_db, other =>
        {
            other.Products.Add(new Product(empty, "Race Jacket", "race-jacket", "Race", 900m, false, false, Seeders.SeedTime.UtcDateTime));
            return other.SaveChangesAsync();
        });
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<ConflictException>(() => CreateService(context).DeleteAsync(empty));

        error.Code.ShouldBe(ErrorCodes.CategoryInUse);
        await using var check = _db.CreateContext();
        (await check.Categories.AnyAsync(category => category.Id == empty)).ShouldBeTrue();
    }

    [Fact]
    public async Task CategoryDeletedBeforeTheDelete_Returns404()
    {
        var empty = await AddEmptyCategoryAsync("Coats", "men-coats");
        var interceptor = new BeforeSave(_db, other => other.Categories.Where(category => category.Id == empty).ExecuteDeleteAsync());
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<NotFoundException>(() => CreateService(context).DeleteAsync(empty));

        error.Code.ShouldBe(ErrorCodes.CategoryNotFound);
    }

    [Fact]
    public async Task OtherSaveFailureOnDelete_IsRethrown()
    {
        var empty = await AddEmptyCategoryAsync("Vests", "men-vests");
        await using var context = CreateContext(new FailSave());

        await Should.ThrowAsync<DbUpdateException>(() => CreateService(context).DeleteAsync(empty));
    }

    [Fact]
    public async Task CategoryDeletedBeforeTheRename_Returns404()
    {
        var empty = await AddEmptyCategoryAsync("Caps", "men-caps");
        var interceptor = new BeforeSave(_db, other => other.Categories.Where(category => category.Id == empty).ExecuteDeleteAsync());
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<NotFoundException>(() =>
            CreateService(context).RenameAsync(empty, new RenameCategoryRequest("Hats")));

        error.Code.ShouldBe(ErrorCodes.CategoryNotFound);
    }

    [Fact]
    public async Task ParentOfAChild_IsRefusedBeforeSaving()
    {
        await using var context = _db.CreateContext();

        var error = await Should.ThrowAsync<ValidationException>(() =>
            CreateService(context).CreateAsync(new CreateCategoryRequest("Polo", _tShirtsId)));

        error.Errors!.Keys.ShouldContain("parentId");
    }

    private async Task<int> AddEmptyCategoryAsync(string name, string slug)
    {
        await using var context = _db.CreateContext();
        var category = new Category(name, slug, _menId);
        context.Categories.Add(category);
        await context.SaveChangesAsync();
        return category.Id;
    }

    private AppDbContext CreateContext(IInterceptor interceptor) =>
        new(new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(_db.ConnectionString)
            .AddInterceptors(interceptor)
            .Options);

    private static AdminCategoryService CreateService(AppDbContext context) =>
        new(context, new CreateCategoryRequestValidator(), new RenameCategoryRequestValidator(), NullLogger<AdminCategoryService>.Instance);

    /// <summary>Runs <c>change</c> through another context just before the first save that changes a category.</summary>
    private sealed class BeforeSave(TestDatabase db, Func<AppDbContext, Task<int>> change) : SaveChangesInterceptor
    {
        private bool _fired;

        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            var changesCategory = eventData.Context?.ChangeTracker.Entries<Category>()
                .Any(entry => entry.State is EntityState.Added or EntityState.Modified or EntityState.Deleted) == true;
            if (_fired || !changesCategory)
            {
                return result;
            }

            _fired = true;
            await using var other = db.CreateContext();
            await change(other);
            return result;
        }
    }

    /// <summary>Fails every save that changes a category, as an unrelated database error would.</summary>
    private sealed class FailSave : SaveChangesInterceptor
    {
        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default) =>
            eventData.Context!.ChangeTracker.Entries<Category>().Any(entry => entry.State is EntityState.Added or EntityState.Deleted)
                ? throw new DbUpdateException("Simulated database failure.")
                : ValueTask.FromResult(result);
    }
}
