using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Common.Storage;
using Store.Application.Common.Validation;
using Store.Application.Products.Requests;
using Store.Application.Products.Responses;
using Store.Domain;
using Store.Domain.Entities;
using ValidationException = Store.Application.Common.Errors.ValidationException;

namespace Store.Application.Products.Services;

/// <summary>
/// Admin image upload, update and delete (spec FR-017–FR-025; research R9). The type is taken from the file's
/// first bytes; the file is stored under a generated name before the record is saved, and removed
/// again if that save fails. A group (product + color, or product + no color) always has one main image.
/// </summary>
public sealed class AdminImageService(
    IAppDbContext db,
    IFileStorage storage,
    IValidator<UpdateImageRequest> updateValidator,
    ILogger<AdminImageService> logger)
{
    public const string InvalidImageMessage = "The file must be a JPEG, PNG or WebP image of at most 5 MB.";

    /// <summary>
    /// Moves the main flag to this image (clearing the group's other main) and/or sets its display
    /// order (spec FR-023). The main image cannot be unset directly: the group always keeps one.
    /// Runs in <see cref="ConcurrencyRetry"/>, so an image of the group deleted meanwhile is re-read.
    /// </summary>
    public async Task<AdminImageResponse> UpdateAsync(int imageId, UpdateImageRequest request, CancellationToken cancellationToken = default)
    {
        await updateValidator.ValidateOrThrowAsync(request, cancellationToken);
        await ConcurrencyRetry.RunAsync(
            db,
            token => UpdateOnceAsync(imageId, request, token),
            () => ImageConflict(imageId),
            cancellationToken);

        return await db.ProductImages
            .AsNoTracking()
            .Where(image => image.Id == imageId)
            .Select(AdminProductMapping.ToImage)
            .SingleAsync(cancellationToken);
    }

    /// <summary>
    /// Deletes the image record (spec FR-024, FR-025): promotes the next main of its group (display
    /// order, then id) and deactivates an active product left without images, in one save. After the
    /// commit an uploaded file is deleted; seed files never are. A failed file delete is only logged.
    /// </summary>
    public async Task DeleteAsync(int imageId, CancellationToken cancellationToken = default)
    {
        var deleted = await ConcurrencyRetry.RunAsync(
            db,
            token => DeleteOnceAsync(imageId, token),
            () => ImageConflict(imageId),
            cancellationToken);

        logger.LogInformation(
            "Image {ImageId} of product {ProductId} deleted; product deactivated: {Deactivated}",
            imageId,
            deleted.ProductId,
            deleted.Deactivated);
        if (ProductImageUrls.IsUploaded(deleted.Url))
        {
            await DeleteFileAsync(imageId, deleted.ProductId, ProductImageUrls.FileName(deleted.Url));
        }
    }

    public async Task<AdminImageResponse> UploadAsync(int productId, UploadImageRequest request, CancellationToken cancellationToken = default)
    {
        if (!await db.Products.AnyAsync(product => product.Id == productId, cancellationToken))
        {
            throw new NotFoundException(ErrorCodes.ProductNotFound, "Product not found.");
        }

        var extension = await DetectImageAsync(request, cancellationToken);
        if (request.ColorId is { } colorId)
        {
            await EnsureColorUsedAsync(productId, colorId, cancellationToken);
        }

        var fileName = await storage.SaveAsync(request.Content, extension, cancellationToken);
        var imageId = await SaveRecordOrRemoveFileAsync(productId, request, fileName, cancellationToken);

        logger.LogInformation(
            "Image {ImageId} uploaded for product {ProductId}: {Extension}, {Length} bytes",
            imageId,
            productId,
            extension,
            request.Length);
        return await db.ProductImages
            .AsNoTracking()
            .Where(image => image.Id == imageId)
            .Select(AdminProductMapping.ToImage)
            .SingleAsync(cancellationToken);
    }

    /// <summary>Checks the size, then the signature in the first bytes; returns the extension to store the file with.</summary>
    private static async Task<string> DetectImageAsync(UploadImageRequest request, CancellationToken cancellationToken)
    {
        if (request.Length <= 0 || request.Length > ImageLimits.MaxBytes)
        {
            throw InvalidImage();
        }

        var header = new byte[ImageSignatures.HeaderLength];
        var read = await request.Content.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, cancellationToken);
        var extension = ImageSignatures.Detect(header.AsSpan(0, read)) ?? throw InvalidImage();
        request.Content.Position = 0;
        return extension;
    }

    private async Task EnsureColorUsedAsync(int productId, int colorId, CancellationToken cancellationToken)
    {
        var used = await db.ProductVariants.AnyAsync(
            variant => variant.ProductId == productId && variant.ColorId == colorId,
            cancellationToken);
        if (!used)
        {
            throw ValidationException.ForField("colorId", "The color must be one of the product's variant colors.");
        }
    }

    /// <summary>
    /// Saves the image record; the file is already written and is not written again. The save runs in
    /// <see cref="ConcurrencyRetry"/>: a main image of the group deleted meanwhile makes the next
    /// attempt re-read the group. If the save fails for good (including 3 conflicts → 409
    /// <c>imageConflict</c>), the written file is deleted (spec FR-025).
    /// </summary>
    private async Task<int> SaveRecordOrRemoveFileAsync(
        int productId,
        UploadImageRequest request,
        string fileName,
        CancellationToken cancellationToken)
    {
        try
        {
            return await ConcurrencyRetry.RunAsync(
                db,
                token => AddImageAsync(productId, request, fileName, token),
                () => UploadConflict(productId),
                cancellationToken);
        }
        catch
        {
            await storage.DeleteAsync(fileName, CancellationToken.None);
            logger.LogWarning("Image record for product {ProductId} not saved; its uploaded file was removed", productId);
            throw;
        }
    }

    /// <summary>
    /// Adds the image last in its group (capped at <see cref="StoreLimits.MaxImageDisplayOrder"/>) and
    /// makes it main when asked or when the group has no main image yet, clearing the previous main.
    /// </summary>
    private async Task<int> AddImageAsync(int productId, UploadImageRequest request, string fileName, CancellationToken cancellationToken)
    {
        var group = db.ProductImages.Where(image => image.ProductId == productId && image.ColorId == request.ColorId);
        var currentMain = await group.Where(image => image.IsMain).ToListAsync(cancellationToken);
        var lastOrder = await group.MaxAsync(image => (int?)image.DisplayOrder, cancellationToken) ?? 0;

        var makeMain = request.IsMain || currentMain.Count == 0;
        if (makeMain)
        {
            currentMain.ForEach(image => image.ClearMain());
        }

        var image = new ProductImage(
            productId,
            request.ColorId,
            ProductImageUrls.ForUpload(fileName),
            Math.Min(lastOrder + 1, StoreLimits.MaxImageDisplayOrder),
            makeMain);
        db.ProductImages.Add(image);
        await db.SaveChangesAsync(cancellationToken);
        return image.Id;
    }

    /// <summary>One update attempt; runs inside the transaction opened by <see cref="ConcurrencyRetry"/>.</summary>
    private async Task<bool> UpdateOnceAsync(int imageId, UpdateImageRequest request, CancellationToken cancellationToken)
    {
        var image = await db.ProductImages.SingleOrDefaultAsync(candidate => candidate.Id == imageId, cancellationToken)
            ?? throw ImageNotFound();

        if (request.IsMain == false && image.IsMain)
        {
            throw ValidationException.ForField("isMain", "Mark another image of this color as main instead.");
        }

        if (request.IsMain == true && !image.IsMain)
        {
            var otherMains = await GroupOf(image).Where(candidate => candidate.IsMain).ToListAsync(cancellationToken);
            otherMains.ForEach(candidate => candidate.ClearMain());
            image.MarkMain();
        }

        if (request.DisplayOrder is { } displayOrder)
        {
            image.SetDisplayOrder(displayOrder);
        }

        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Image {ImageId} of product {ProductId} updated", imageId, image.ProductId);
        return true;
    }

    /// <summary>One delete attempt; runs inside the transaction opened by <see cref="ConcurrencyRetry"/>.</summary>
    private async Task<(int ProductId, string Url, bool Deactivated)> DeleteOnceAsync(int imageId, CancellationToken cancellationToken)
    {
        var image = await db.ProductImages
            .Include(candidate => candidate.Product)
            .SingleOrDefaultAsync(candidate => candidate.Id == imageId, cancellationToken)
            ?? throw ImageNotFound();

        db.ProductImages.Remove(image);
        if (image.IsMain)
        {
            var next = await GroupOf(image)
                .OrderBy(candidate => candidate.DisplayOrder)
                .ThenBy(candidate => candidate.Id)
                .FirstOrDefaultAsync(cancellationToken);
            next?.MarkMain();
        }

        var product = image.Product;
        var deactivate = product.IsActive
            && !await db.ProductImages.AnyAsync(candidate => candidate.ProductId == product.Id && candidate.Id != imageId, cancellationToken);
        if (deactivate)
        {
            product.Deactivate();
        }

        await db.SaveChangesAsync(cancellationToken);
        return (product.Id, image.Url, deactivate);
    }

    /// <summary>The images that share a main flag with <paramref name="image"/>: same product and color (or no color).</summary>
    private IQueryable<ProductImage> GroupOf(ProductImage image) =>
        db.ProductImages.Where(candidate =>
            candidate.ProductId == image.ProductId && candidate.ColorId == image.ColorId && candidate.Id != image.Id);

    /// <summary>The record is already gone; a file that cannot be deleted is logged and left behind.</summary>
    private async Task DeleteFileAsync(int imageId, int productId, string fileName)
    {
        try
        {
            await storage.DeleteAsync(fileName, CancellationToken.None);
        }
        catch (Exception exception)
        {
            logger.LogWarning(
                "File of deleted image {ImageId} of product {ProductId} was not removed: {ExceptionType}",
                imageId,
                productId,
                exception.GetType().Name);
        }
    }

    private ConflictException ImageConflict(int imageId)
    {
        logger.LogWarning(
            "Change of image {ImageId} gave up after {Attempts} conflicting attempts",
            imageId,
            ConcurrencyRetry.MaxAttempts);
        return ImageConflictError();
    }

    private ConflictException UploadConflict(int productId)
    {
        logger.LogWarning(
            "Image upload for product {ProductId} gave up after {Attempts} conflicting attempts",
            productId,
            ConcurrencyRetry.MaxAttempts);
        return ImageConflictError();
    }

    private static ConflictException ImageConflictError() =>
        new(ErrorCodes.ImageConflict, "The images changed meanwhile. Please reload and try again.");

    private static NotFoundException ImageNotFound() => new(ErrorCodes.ImageNotFound, "Image not found.");

    private static BadRequestException InvalidImage() => new(ErrorCodes.InvalidImage, InvalidImageMessage);
}
