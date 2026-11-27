using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Common.Storage;
using Store.Application.Products.Requests;
using Store.Application.Products.Responses;
using Store.Domain;
using Store.Domain.Entities;
using ValidationException = Store.Application.Common.Errors.ValidationException;

namespace Store.Application.Products.Services;

/// <summary>
/// Admin image upload (spec FR-017–FR-022, FR-025; research R9). The type is taken from the file's
/// first bytes; the file is stored under a generated name before the record is saved, and removed
/// again if that save fails. A group (product + color, or product + no color) always has one main image.
/// </summary>
public sealed class AdminImageService(IAppDbContext db, IFileStorage storage, ILogger<AdminImageService> logger)
{
    public const string InvalidImageMessage = "The file must be a JPEG, PNG or WebP image of at most 5 MB.";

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

    /// <summary>Saves the image record; if that fails, the already written file is deleted (spec FR-025).</summary>
    private async Task<int> SaveRecordOrRemoveFileAsync(
        int productId,
        UploadImageRequest request,
        string fileName,
        CancellationToken cancellationToken)
    {
        try
        {
            return await AddImageAsync(productId, request, fileName, cancellationToken);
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

    private static BadRequestException InvalidImage() => new(ErrorCodes.InvalidImage, InvalidImageMessage);
}
