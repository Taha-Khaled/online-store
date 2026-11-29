using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Common.Slugs;
using Store.Application.Common.Validation;
using Store.Application.Products.Requests;
using Store.Application.Products.Responses;
using Store.Domain.Entities;
using ValidationException = Store.Application.Common.Errors.ValidationException;

namespace Store.Application.Products.Services;

/// <summary>
/// Admin product list, create, details and status (spec FR-004–FR-009, FR-011; research R4, R5). New
/// products start inactive; activation needs at least one variant and one image.
/// </summary>
public sealed class AdminProductService(
    IAppDbContext db,
    IValidator<SaveProductRequest> saveValidator,
    IValidator<SetProductStatusRequest> statusValidator,
    IValidator<AdminProductListQuery> listValidator,
    IOptions<ShopOptions> shopOptions,
    TimeProvider timeProvider,
    ILogger<AdminProductService> logger)
{
    /// <summary>All products, active or not, with stock figures and the main image (spec FR-004, FR-005).</summary>
    public async Task<PagedResponse<AdminProductListItemResponse>> ListAsync(
        AdminProductListQuery query,
        CancellationToken cancellationToken = default)
    {
        var normalized = query with { Search = query.Search?.Trim() };
        await listValidator.ValidateOrThrowAsync(normalized, cancellationToken);
        var sort = normalized.Sort is null
            ? AdminProductSort.Newest
            : Enum.Parse<AdminProductSort>(normalized.Sort, ignoreCase: true);
        var threshold = shopOptions.Value.LowStockThreshold;

        var products = db.Products.AsNoTracking().ApplyAdminFilters(normalized, threshold);
        var totalCount = await products.CountAsync(cancellationToken);
        var totalPages = (int)Math.Ceiling(totalCount / (double)normalized.PageSize);
        var offset = (long)(normalized.Page - 1) * normalized.PageSize;
        if (offset >= totalCount)
        {
            return new PagedResponse<AdminProductListItemResponse>([], normalized.Page, normalized.PageSize, totalCount, totalPages);
        }

        var items = await products
            .ApplyAdminSort(sort)
            .Skip((int)offset)
            .Take(normalized.PageSize)
            .Select(product => new AdminProductListItemResponse(
                product.Id,
                product.Name,
                product.Slug,
                new AdminProductListCategoryResponse(product.Category.Id, product.Category.Name),
                product.Price,
                product.IsActive,
                product.IsFeatured,
                product.Variants.Count,
                product.Variants.Sum(variant => variant.Stock),
                product.Images
                    .Where(image => image.IsMain)
                    .OrderBy(image => image.DisplayOrder)
                    .ThenBy(image => image.Id)
                    .Select(image => image.Url)
                    .FirstOrDefault(),
                product.Variants.Any(variant => variant.Stock >= 1 && variant.Stock <= threshold)))
            .ToListAsync(cancellationToken);

        return new PagedResponse<AdminProductListItemResponse>(items, normalized.Page, normalized.PageSize, totalCount, totalPages);
    }

    public async Task<AdminProductDetailsResponse> GetAsync(int productId, CancellationToken cancellationToken = default)
    {
        var header = await db.Products
            .AsNoTracking()
            .Where(product => product.Id == productId)
            .Select(product => new ProductHeader(
                product.Id,
                product.Name,
                product.Slug,
                product.Description,
                product.Price,
                new AdminProductCategoryResponse(
                    product.Category.Id,
                    product.Category.Name,
                    product.Category.ParentCategory != null ? product.Category.ParentCategory.Name : null),
                product.IsActive,
                product.IsFeatured,
                product.CreatedAt))
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw ProductNotFound();

        var variants = await db.ProductVariants
            .AsNoTracking()
            .Where(variant => variant.ProductId == productId)
            .OrderBy(variant => variant.Color.Name)
            .ThenBy(variant => variant.Size.DisplayOrder)
            .Select(AdminProductMapping.ToVariant)
            .ToListAsync(cancellationToken);

        var images = await db.ProductImages
            .AsNoTracking()
            .Where(image => image.ProductId == productId)
            .OrderBy(image => image.Color != null ? image.Color.Name : string.Empty)
            .ThenBy(image => image.DisplayOrder)
            .ThenBy(image => image.Id)
            .Select(AdminProductMapping.ToImage)
            .ToListAsync(cancellationToken);

        return new AdminProductDetailsResponse(
            header.Id,
            header.Name,
            header.Slug,
            header.Description,
            header.Price,
            header.Category,
            header.IsActive,
            header.IsFeatured,
            header.CreatedAt,
            variants,
            images);
    }

    public async Task<AdminProductDetailsResponse> CreateAsync(SaveProductRequest request, CancellationToken cancellationToken = default)
    {
        var details = Normalize(request);
        await saveValidator.ValidateOrThrowAsync(details, cancellationToken);
        await EnsureChildCategoryAsync(details.CategoryId, cancellationToken);
        var slug = ResolveSlug(details);
        await EnsureSlugAvailableAsync(slug, productId: 0, cancellationToken);

        var product = Product.Create(
            details.CategoryId,
            details.Name!,
            slug,
            details.Description!,
            details.Price,
            details.IsFeatured,
            timeProvider.GetUtcNow().UtcDateTime);
        db.Products.Add(product);
        await SaveWithSlugCheckAsync(slug, productId: 0, cancellationToken);

        logger.LogInformation("Product {ProductId} created (inactive) in category {CategoryId}", product.Id, product.CategoryId);
        return await GetAsync(product.Id, cancellationToken);
    }

    /// <summary>
    /// Changes name, slug, description, price, category and featured flag (spec FR-010; research R5).
    /// Same rules as create; a null slug keeps the current one; the active flag is not touched.
    /// Carts follow the new price; orders keep their stored item prices.
    /// </summary>
    public async Task<AdminProductDetailsResponse> UpdateAsync(
        int productId,
        SaveProductRequest request,
        CancellationToken cancellationToken = default)
    {
        var details = Normalize(request);
        await saveValidator.ValidateOrThrowAsync(details, cancellationToken);
        var product = await db.Products.SingleOrDefaultAsync(candidate => candidate.Id == productId, cancellationToken)
            ?? throw ProductNotFound();
        await EnsureChildCategoryAsync(details.CategoryId, cancellationToken);
        var slug = details.Slug is null ? product.Slug : ResolveSlug(details);
        await EnsureSlugAvailableAsync(slug, productId, cancellationToken);

        product.UpdateDetails(details.CategoryId, details.Name!, slug, details.Description!, details.Price, details.IsFeatured);
        await SaveWithSlugCheckAsync(slug, productId, cancellationToken);

        logger.LogInformation("Product {ProductId} updated in category {CategoryId}", productId, product.CategoryId);
        return await GetAsync(productId, cancellationToken);
    }

    public async Task<AdminProductDetailsResponse> SetStatusAsync(
        int productId,
        SetProductStatusRequest request,
        CancellationToken cancellationToken = default)
    {
        await statusValidator.ValidateOrThrowAsync(request, cancellationToken);
        var product = await db.Products.SingleOrDefaultAsync(candidate => candidate.Id == productId, cancellationToken)
            ?? throw ProductNotFound();

        if (request.Active == true)
        {
            await EnsureReadyAsync(productId, cancellationToken);
            product.Activate();
        }
        else
        {
            product.Deactivate();
        }

        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Product {ProductId} active set to {IsActive}", productId, product.IsActive);
        return await GetAsync(productId, cancellationToken);
    }

    private static SaveProductRequest Normalize(SaveProductRequest request) => request with
    {
        Name = request.Name?.Trim() ?? string.Empty,
        Slug = string.IsNullOrWhiteSpace(request.Slug) ? null : request.Slug.Trim(),
        Description = request.Description?.Trim() ?? string.Empty
    };

    /// <summary>The given slug, or one generated from the name; never empty and never reserved.</summary>
    private static string ResolveSlug(SaveProductRequest details)
    {
        var field = details.Slug is null ? "name" : "slug";
        var slug = details.Slug ?? SlugRules.FromName(details.Name);
        if (slug.Length == 0)
        {
            throw ValidationException.ForField(field, "The name must contain at least one letter or digit.");
        }

        if (SlugRules.IsReservedProductSlug(slug))
        {
            throw ValidationException.ForField(field, $"The slug '{slug}' is reserved.");
        }

        return slug;
    }

    /// <summary>Products sit in child categories only (spec FR-008); unknown and top-level ids are 400.</summary>
    private async Task EnsureChildCategoryAsync(int categoryId, CancellationToken cancellationToken)
    {
        var isChild = await db.Categories.AnyAsync(
            category => category.Id == categoryId && category.ParentCategoryId != null,
            cancellationToken);
        if (!isChild)
        {
            throw ValidationException.ForField("categoryId", "Choose an existing subcategory; products cannot be placed in a top-level category.");
        }
    }

    private async Task EnsureSlugAvailableAsync(string slug, int productId, CancellationToken cancellationToken)
    {
        if (await SlugTakenAsync(slug, productId, cancellationToken))
        {
            throw SlugAlreadyExists();
        }
    }

    /// <summary>The unique index is the safety net for a concurrent save of the same slug (research R3).</summary>
    private async Task SaveWithSlugCheckAsync(string slug, int productId, CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            if (!await SlugTakenAsync(slug, productId, cancellationToken))
            {
                throw;
            }

            throw SlugAlreadyExists();
        }
    }

    private Task<bool> SlugTakenAsync(string slug, int productId, CancellationToken cancellationToken) =>
        db.Products.AnyAsync(product => product.Slug == slug && product.Id != productId, cancellationToken);

    private async Task EnsureReadyAsync(int productId, CancellationToken cancellationToken)
    {
        var hasVariants = await db.ProductVariants.AnyAsync(variant => variant.ProductId == productId, cancellationToken);
        var hasImages = await db.ProductImages.AnyAsync(image => image.ProductId == productId, cancellationToken);
        if (hasVariants && hasImages)
        {
            return;
        }

        logger.LogInformation(
            "Activation of product {ProductId} refused: variants {HasVariants}, images {HasImages}",
            productId,
            hasVariants,
            hasImages);
        throw new ConflictException(
            ErrorCodes.ProductNotReady,
            "A product needs at least one variant and one image before it can be activated.",
            new { hasVariants, hasImages });
    }

    private static ConflictException SlugAlreadyExists() =>
        new(ErrorCodes.SlugAlreadyExists, "Another product already uses this slug.");

    private static NotFoundException ProductNotFound() => new(ErrorCodes.ProductNotFound, "Product not found.");

    private sealed record ProductHeader(
        int Id,
        string Name,
        string Slug,
        string Description,
        decimal Price,
        AdminProductCategoryResponse Category,
        bool IsActive,
        bool IsFeatured,
        DateTime CreatedAt);
}
