using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging;
using Shouldly;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Common.Storage;
using Store.Application.Products.Requests;
using Store.Application.Products.Services;
using Store.Application.Products.Validators;
using Store.Domain.Entities;
using Store.Infrastructure.Persistence;
using Store.Infrastructure.Tests.Fixtures;

namespace Store.Infrastructure.Tests.Catalog;

/// <summary>
/// Image update and delete when another request deletes images of the same group meanwhile (spec
/// SC-003: never an unhandled error): each attempt re-reads; the image itself gone → 404; still
/// conflicting after 3 attempts → 409 <c>imageConflict</c>. Also: a file that cannot be removed
/// after the record is deleted is only logged.
/// </summary>
public sealed class ImageChangeRaceTests : IAsyncLifetime
{
    private readonly TestDatabase _db = new();
    private readonly ListLogger<AdminImageService> _logger = new();
    private int _productId;
    private int _blackId;

    public async Task InitializeAsync()
    {
        await using var context = _db.CreateContext();
        await context.Database.MigrateAsync();
        await Seeders.CreateDatabaseSeeder(context, Seeders.DefaultOptions()).SeedAsync();
        _productId = await context.Products.Where(product => product.Slug == "classic-cotton-t-shirt").Select(product => product.Id).SingleAsync();
        _blackId = await context.Colors.Where(color => color.Name == "Black").Select(color => color.Id).SingleAsync();
    }

    public Task DisposeAsync() => _db.DisposeAsync();

    [Fact]
    public async Task DeleteMain_WhileTheImageToPromoteIsDeleted_NextAttemptPromotesTheOneAfter()
    {
        var (main, second, third) = await AddBlackImagesAsync();
        var interceptor = new BeforeSave(_db, other => DeleteImageAsync(other, second), times: 1);
        await using var context = CreateContext(interceptor);

        await CreateService(context, new RecordingStorage()).DeleteAsync(main);

        interceptor.Fired.ShouldBe(1);
        await using var check = _db.CreateContext();
        var remaining = await check.ProductImages.Where(image => image.ProductId == _productId && image.ColorId == _blackId).ToListAsync();
        remaining.ShouldHaveSingleItem().Id.ShouldBe(third);
        remaining[0].IsMain.ShouldBeTrue();
    }

    [Fact]
    public async Task Delete_WhenTheImageItselfIsDeletedMeanwhile_Returns404()
    {
        var (main, _, _) = await AddBlackImagesAsync();
        var interceptor = new BeforeSave(_db, other => DeleteImageAsync(other, main), times: 1);
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<NotFoundException>(() => CreateService(context, new RecordingStorage()).DeleteAsync(main));

        error.Code.ShouldBe(ErrorCodes.ImageNotFound);
    }

    [Fact]
    public async Task Update_ConflictingThreeTimes_Returns409ImageConflict_AndChangesNothing()
    {
        var (_, second, _) = await AddBlackImagesAsync();
        var interceptor = new BeforeSave(_db, ReplaceMainAsync, times: ConcurrencyRetry.MaxAttempts);
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<ConflictException>(() =>
            CreateService(context, new RecordingStorage()).UpdateAsync(second, new UpdateImageRequest(true, null)));

        error.Code.ShouldBe(ErrorCodes.ImageConflict);
        interceptor.Fired.ShouldBe(ConcurrencyRetry.MaxAttempts);
        await using var check = _db.CreateContext();
        (await check.ProductImages.SingleAsync(image => image.Id == second)).IsMain.ShouldBeFalse();
        _logger.Entries.ShouldContain(entry => entry.Level == LogLevel.Warning && entry.Message.Contains($"{ConcurrencyRetry.MaxAttempts} conflicting attempts"));
    }

    [Fact]
    public async Task UploadedFileThatCannotBeRemoved_IsLogged_AndTheDeleteSucceeds()
    {
        var (main, _, _) = await AddBlackImagesAsync();
        await using var context = _db.CreateContext();
        var storage = new RecordingStorage { Fail = true };

        await CreateService(context, storage).DeleteAsync(main);

        storage.Deleted.ShouldBe(["main.png"]);
        await using var check = _db.CreateContext();
        (await check.ProductImages.AnyAsync(image => image.Id == main)).ShouldBeFalse();
        _logger.Entries.ShouldContain(entry =>
            entry.Level == LogLevel.Warning
            && entry.Message == $"File of deleted image {main} of product {_productId} was not removed: IOException");
    }

    /// <summary>Replaces the seeded Black images with three uploaded ones (display order 1, 2, 3; the first is main).</summary>
    private async Task<(int Main, int Second, int Third)> AddBlackImagesAsync()
    {
        await using var context = _db.CreateContext();
        await context.ProductImages.Where(image => image.ProductId == _productId && image.ColorId == _blackId).ExecuteDeleteAsync();
        var images = new[]
        {
            new ProductImage(_productId, _blackId, "/images/uploads/main.png", 1, true),
            new ProductImage(_productId, _blackId, "/images/uploads/second.png", 2, false),
            new ProductImage(_productId, _blackId, "/images/uploads/third.png", 3, false)
        };
        context.ProductImages.AddRange(images);
        await context.SaveChangesAsync();
        return (images[0].Id, images[1].Id, images[2].Id);
    }

    /// <summary>Another admin replaces the Black main image with a new one: the main the attempt read is gone.</summary>
    private async Task<int> ReplaceMainAsync(AppDbContext other)
    {
        await other.ProductImages
            .Where(image => image.ProductId == _productId && image.ColorId == _blackId && image.IsMain)
            .ExecuteDeleteAsync();
        other.ProductImages.Add(new ProductImage(_productId, _blackId, "/images/uploads/replacement.png", 4, true));
        return await other.SaveChangesAsync();
    }

    private static Task<int> DeleteImageAsync(AppDbContext other, int imageId) =>
        other.ProductImages.Where(image => image.Id == imageId).ExecuteDeleteAsync();

    private AppDbContext CreateContext(IInterceptor interceptor) =>
        new(new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(_db.ConnectionString)
            .AddInterceptors(interceptor)
            .Options);

    private AdminImageService CreateService(AppDbContext context, IFileStorage storage) =>
        new(context, storage, new UpdateImageRequestValidator(), _logger);

    /// <summary>Before each of the first <c>times</c> saves that change images, runs <c>change</c> through another context.</summary>
    private sealed class BeforeSave(TestDatabase db, Func<AppDbContext, Task<int>> change, int times) : SaveChangesInterceptor
    {
        public int Fired { get; private set; }

        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            var changesImages = eventData.Context?.ChangeTracker.Entries<ProductImage>()
                .Any(entry => entry.State is EntityState.Modified or EntityState.Deleted) == true;
            if (Fired >= times || !changesImages)
            {
                return result;
            }

            Fired++;
            await using var other = db.CreateContext();
            await change(other);
            return result;
        }
    }

    /// <summary>Records file deletes; optionally fails them.</summary>
    private sealed class RecordingStorage : IFileStorage
    {
        public bool Fail { get; init; }

        public List<string> Deleted { get; } = [];

        public Task<string> SaveAsync(Stream content, string extension, CancellationToken cancellationToken = default) =>
            throw new NotSupportedException();

        public Task DeleteAsync(string fileName, CancellationToken cancellationToken = default)
        {
            Deleted.Add(fileName);
            return Fail ? Task.FromException(new IOException("Disk unavailable.")) : Task.CompletedTask;
        }
    }
}
