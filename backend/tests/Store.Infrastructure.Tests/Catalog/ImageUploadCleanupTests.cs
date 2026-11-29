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
using Store.Infrastructure.Storage;
using Store.Infrastructure.Tests.Fixtures;

namespace Store.Infrastructure.Tests.Catalog;

/// <summary>
/// Spec FR-025: when the image record cannot be saved after its file was written, the file is
/// removed again, so no orphan file is left in the uploads folder. A main image of the group
/// deleted meanwhile is retried (the file is written once); 3 conflicts → 409 <c>imageConflict</c>.
/// </summary>
public sealed class ImageUploadCleanupTests : IAsyncLifetime
{
    private static readonly byte[] PngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

    private readonly TestDatabase _db = new();
    private readonly string _uploads = Path.Combine(Path.GetTempPath(), "StoreCleanupTests", Guid.NewGuid().ToString("N"));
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

    public async Task DisposeAsync()
    {
        if (Directory.Exists(_uploads))
        {
            Directory.Delete(_uploads, recursive: true);
        }

        await _db.DisposeAsync();
    }

    [Fact]
    public async Task RecordSaveFails_TheWrittenFileIsRemoved_AndTheErrorPropagates()
    {
        await using var context = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(_db.ConnectionString)
            .AddInterceptors(new FailImageSave())
            .Options);
        var service = new AdminImageService(
            context,
            new LocalFileStorage(Options.Create(new UploadsOptions { Path = _uploads })),
            new UpdateImageRequestValidator(),
            NullLogger<AdminImageService>.Instance);
        var bytes = new byte[1024];
        PngSignature.CopyTo(bytes, 0);

        await Should.ThrowAsync<DbUpdateException>(() =>
            service.UploadAsync(_productId, new UploadImageRequest(new MemoryStream(bytes), bytes.Length, _blackId, false)));

        Directory.Exists(_uploads).ShouldBeTrue("the file was written before the save");
        Directory.GetFiles(_uploads).ShouldBeEmpty();
        await using var check = _db.CreateContext();
        (await check.ProductImages.CountAsync(image => image.Url.StartsWith("/images/uploads/"))).ShouldBe(0);
    }

    [Fact]
    public async Task MainDeletedBetweenReadAndSave_NextAttemptSaves_TheNewImageIsMain_AndTheFileStays()
    {
        var interceptor = new ReplaceMainBeforeSave(_db, _productId, _blackId, times: 1, addReplacement: false);
        await using var context = CreateContext(interceptor);

        var image = await CreateService(context).UploadAsync(_productId, PngRequest(isMain: true));

        interceptor.Fired.ShouldBe(1);
        image.IsMain.ShouldBeTrue();
        Directory.GetFiles(_uploads).ShouldHaveSingleItem();
        await using var check = _db.CreateContext();
        var group = await check.ProductImages.Where(candidate => candidate.ProductId == _productId && candidate.ColorId == _blackId).ToListAsync();
        group.ShouldHaveSingleItem().Id.ShouldBe(image.Id);
    }

    [Fact]
    public async Task MainReplacedBeforeEverySave_Returns409ImageConflict_AndRemovesTheFile()
    {
        var interceptor = new ReplaceMainBeforeSave(_db, _productId, _blackId, times: ConcurrencyRetry.MaxAttempts, addReplacement: true);
        await using var context = CreateContext(interceptor);

        var error = await Should.ThrowAsync<ConflictException>(() => CreateService(context).UploadAsync(_productId, PngRequest(isMain: true)));

        error.Code.ShouldBe(ErrorCodes.ImageConflict);
        interceptor.Fired.ShouldBe(ConcurrencyRetry.MaxAttempts);
        Directory.GetFiles(_uploads).ShouldBeEmpty();
        await using var check = _db.CreateContext();
        (await check.ProductImages.CountAsync(image => image.Url.StartsWith("/images/uploads/"))).ShouldBe(0);
    }

    private UploadImageRequest PngRequest(bool isMain)
    {
        var bytes = new byte[1024];
        PngSignature.CopyTo(bytes, 0);
        return new UploadImageRequest(new MemoryStream(bytes), bytes.Length, _blackId, isMain);
    }

    private AppDbContext CreateContext(IInterceptor interceptor) =>
        new(new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(_db.ConnectionString)
            .AddInterceptors(interceptor)
            .Options);

    private AdminImageService CreateService(AppDbContext context) =>
        new(
            context,
            new LocalFileStorage(Options.Create(new UploadsOptions { Path = _uploads })),
            new UpdateImageRequestValidator(),
            NullLogger<AdminImageService>.Instance);

    /// <summary>
    /// Before each of the first <c>times</c> saves that add an image, another connection deletes the
    /// group's main image (the one the attempt read and is clearing); with <c>addReplacement</c> it
    /// adds a new main, so the next attempt meets the same race again.
    /// </summary>
    private sealed class ReplaceMainBeforeSave(TestDatabase db, int productId, int colorId, int times, bool addReplacement)
        : SaveChangesInterceptor
    {
        public int Fired { get; private set; }

        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            var addsImage = eventData.Context?.ChangeTracker.Entries<ProductImage>().Any(entry => entry.State == EntityState.Added) == true;
            if (Fired >= times || !addsImage)
            {
                return result;
            }

            Fired++;
            await using var other = db.CreateContext();
            await other.ProductImages
                .Where(image => image.ProductId == productId && image.ColorId == colorId && image.IsMain)
                .ExecuteDeleteAsync(cancellationToken);
            if (addReplacement)
            {
                other.ProductImages.Add(new ProductImage(productId, colorId, $"/images/products/replacement-{Fired}.jpg", 1, true));
                await other.SaveChangesAsync(cancellationToken);
            }

            return result;
        }
    }

    /// <summary>Fails the save that adds the image record.</summary>
    private sealed class FailImageSave : SaveChangesInterceptor
    {
        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default) =>
            eventData.Context!.ChangeTracker.Entries<ProductImage>().Any(entry => entry.State == EntityState.Added)
                ? throw new DbUpdateException("Simulated failure while saving the image record.")
                : ValueTask.FromResult(result);
    }
}
