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
/// Admin variants (spec FR-013–FR-016; research R6, R7). Create: one variant per product, color and
/// size; the unique index is the safety net for a concurrent duplicate (research R3 re-check).
/// Stock update: only with the version token the admin loaded, so a sale made in between is never
/// overwritten.
/// </summary>
public sealed class AdminVariantService(
    IAppDbContext db,
    IValidator<CreateVariantRequest> createValidator,
    IValidator<UpdateVariantStockRequest> stockValidator,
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
        return await GetVariantAsync(variant.Id, cancellationToken);
    }

    /// <summary>
    /// Sets the stock to an absolute value (research R6). The save is sent with the client's token as
    /// the rowversion to match, so a checkout or cancel committed after the admin loaded the variant
    /// makes it fail with 409 <c>stockChanged</c> and the current stock and token. No retry: the
    /// admin decides again with the current number.
    /// </summary>
    public async Task<AdminVariantResponse> SetStockAsync(
        int variantId,
        UpdateVariantStockRequest request,
        CancellationToken cancellationToken = default)
    {
        await stockValidator.ValidateOrThrowAsync(request, cancellationToken);
        var clientVersion = request.Version!;
        var variant = await db.ProductVariants.SingleOrDefaultAsync(candidate => candidate.Id == variantId, cancellationToken)
            ?? throw VariantNotFound();

        if (!variant.RowVersion.AsSpan().SequenceEqual(clientVersion))
        {
            throw StockChanged(variant.Id, variant.Stock, variant.RowVersion);
        }

        var oldStock = variant.Stock;
        db.Entry(variant).Property(candidate => candidate.RowVersion).OriginalValue = clientVersion;
        variant.SetStock(request.Stock!.Value);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            throw await CurrentStockConflictAsync(variantId, cancellationToken);
        }

        logger.LogInformation("Stock of variant {VariantId} set from {OldStock} to {NewStock}", variantId, oldStock, variant.Stock);
        return await GetVariantAsync(variantId, cancellationToken);
    }

    /// <summary>
    /// Deletes a variant that no order uses (research R8). Cart lines go with it through the cascade
    /// foreign key; an active product left without variants is deactivated in the same save. If a
    /// checkout adds an order line meanwhile, the restrict foreign key refuses the delete and the
    /// re-check reports 409 <c>variantInUse</c>.
    /// </summary>
    public async Task DeleteAsync(int variantId, CancellationToken cancellationToken = default)
    {
        var variant = await db.ProductVariants
            .Include(candidate => candidate.Product)
            .SingleOrDefaultAsync(candidate => candidate.Id == variantId, cancellationToken)
            ?? throw VariantNotFound();

        if (await IsInUseAsync(variantId, cancellationToken))
        {
            throw VariantInUse(variantId);
        }

        db.ProductVariants.Remove(variant);
        var product = variant.Product;
        var deactivate = product.IsActive && !await HasOtherVariantsAsync(variant, cancellationToken);
        if (deactivate)
        {
            product.Deactivate();
        }

        await SaveWithInUseCheckAsync(variantId, cancellationToken);
        logger.LogInformation(
            "Variant {VariantId} of product {ProductId} deleted; product deactivated: {Deactivated}",
            variantId,
            product.Id,
            deactivate);
    }

    private async Task SaveWithInUseCheckAsync(int variantId, CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            if (!await IsInUseAsync(variantId, cancellationToken))
            {
                throw;
            }

            throw VariantInUse(variantId);
        }
    }

    private Task<bool> IsInUseAsync(int variantId, CancellationToken cancellationToken) =>
        db.OrderItems.AnyAsync(item => item.ProductVariantId == variantId, cancellationToken);

    private Task<bool> HasOtherVariantsAsync(ProductVariant variant, CancellationToken cancellationToken) =>
        db.ProductVariants.AnyAsync(
            candidate => candidate.ProductId == variant.ProductId && candidate.Id != variant.Id,
            cancellationToken);

    private ConflictException VariantInUse(int variantId)
    {
        logger.LogInformation("Delete of variant {VariantId} refused: it is used by an order", variantId);
        return new ConflictException(ErrorCodes.VariantInUse, "This variant is part of an order and cannot be deleted.");
    }

    /// <summary>After a conflicting save: the variant as it is now, or 404 if it was deleted meanwhile.</summary>
    private async Task<AppException> CurrentStockConflictAsync(int variantId, CancellationToken cancellationToken)
    {
        db.ChangeTracker.Clear();
        var current = await db.ProductVariants
            .AsNoTracking()
            .Where(candidate => candidate.Id == variantId)
            .Select(candidate => new { candidate.Stock, candidate.RowVersion })
            .SingleOrDefaultAsync(cancellationToken);
        return current is null ? VariantNotFound() : StockChanged(variantId, current.Stock, current.RowVersion);
    }

    private Task<AdminVariantResponse> GetVariantAsync(int variantId, CancellationToken cancellationToken) =>
        db.ProductVariants
            .AsNoTracking()
            .Where(candidate => candidate.Id == variantId)
            .Select(AdminProductMapping.ToVariant)
            .SingleAsync(cancellationToken);

    private ConflictException StockChanged(int variantId, int stock, byte[] version)
    {
        logger.LogInformation("Stock update of variant {VariantId} refused: the stock changed since it was loaded", variantId);
        return new ConflictException(
            ErrorCodes.StockChanged,
            "The stock changed since you loaded it.",
            new { variantId, stock, version });
    }

    private static NotFoundException VariantNotFound() => new(ErrorCodes.VariantNotFound, "Variant not found.");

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
