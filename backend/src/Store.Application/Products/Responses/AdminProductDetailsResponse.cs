namespace Store.Application.Products.Responses;

/// <summary>Everything the admin needs to edit a product, with exact stock (contracts/api.md "AdminProductDetails").</summary>
public sealed record AdminProductDetailsResponse(
    int Id,
    string Name,
    string Slug,
    string Description,
    decimal Price,
    AdminProductCategoryResponse Category,
    bool IsActive,
    bool IsFeatured,
    DateTime CreatedAt,
    IReadOnlyList<AdminVariantResponse> Variants,
    IReadOnlyList<AdminImageResponse> Images);

public sealed record AdminProductCategoryResponse(int Id, string Name, string? ParentName);
