using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Common.Validation;
using Store.Application.Products.Requests;
using Store.Application.Products.Responses;
using Store.Domain.Entities;
using ValidationException = Store.Application.Common.Errors.ValidationException;

namespace Store.Application.Products.Services;

/// <summary>
/// Admin variant create (spec FR-013, FR-014; research R7). One variant per product, color and
/// size; the unique index is the safety net for a concurrent duplicate (research R3 re-check).
/// </summary>
public sealed class AdminVariantService(
    IAppDbContext db,
    IValidator<CreateVariantRequest> createValidator,
    ILogger<AdminVariantService> logger)
{
    public async Task<AdminVariantResponse> CreateAsync(
        int productId,
        CreateVariantRequest request,
        CancellationToken cancellationToken = default)
    {
        await createValidator.ValidateOrThrowAsync(request, cancellationToken);
        if (!await db.Products.AnyAsync(product => product.Id == productId, cancellationToken))
        {
            throw new NotFoundException(ErrorCodes.ProductNotFound, "Product not found.");
        }

        var colorName = await db.Colors.Where(color => color.Id == request.ColorId).Select(color => color.Name).SingleOrDefaultAsync(cancellationToken)
            ?? throw ValidationException.ForField("colorId", "Unknown color.");
        var sizeName = await db.Sizes.Where(size => size.Id == request.SizeId).Select(size => size.Name).SingleOrDefaultAsync(cancellationToken)
            ?? throw ValidationException.ForField("sizeId", "Unknown size.");

        if (await ExistsAsync(productId, request, cancellationToken))
        {
            throw VariantAlreadyExists();
        }

        var variant = new ProductVariant(
            productId,
            request.ColorId,
            request.SizeId,
            VariantSkus.For(productId, colorName, sizeName),
            request.Stock!.Value);
        db.ProductVariants.Add(variant);
        await SaveWithDuplicateCheckAsync(productId, request, cancellationToken);

        logger.LogInformation(
            "Variant {VariantId} created for product {ProductId} with stock {Stock}",
            variant.Id,
            productId,
            variant.Stock);
        return await db.ProductVariants
            .AsNoTracking()
            .Where(candidate => candidate.Id == variant.Id)
            .Select(AdminProductMapping.ToVariant)
            .SingleAsync(cancellationToken);
    }

    private async Task SaveWithDuplicateCheckAsync(int productId, CreateVariantRequest request, CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            if (!await ExistsAsync(productId, request, cancellationToken))
            {
                throw;
            }

            throw VariantAlreadyExists();
        }
    }

    private Task<bool> ExistsAsync(int productId, CreateVariantRequest request, CancellationToken cancellationToken) =>
        db.ProductVariants.AnyAsync(
            variant => variant.ProductId == productId && variant.ColorId == request.ColorId && variant.SizeId == request.SizeId,
            cancellationToken);

    private static ConflictException VariantAlreadyExists() =>
        new(ErrorCodes.VariantAlreadyExists, "This product already has a variant with this color and size.");
}
