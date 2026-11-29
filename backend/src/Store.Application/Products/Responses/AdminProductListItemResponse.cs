namespace Store.Application.Products.Responses;

/// <summary>
/// One row of the admin product list (contracts/api.md "AdminProductListItem"). Inactive products
/// are included; <see cref="HasLowStock"/> means a variant has stock 1 to the low-stock threshold.
/// </summary>
public sealed record AdminProductListItemResponse(
    int Id,
    string Name,
    string Slug,
    AdminProductListCategoryResponse Category,
    decimal Price,
    bool IsActive,
    bool IsFeatured,
    int VariantCount,
    int TotalStock,
    string? MainImageUrl,
    bool HasLowStock);

/// <summary>The product's (child) category.</summary>
public sealed record AdminProductListCategoryResponse(int Id, string Name);
