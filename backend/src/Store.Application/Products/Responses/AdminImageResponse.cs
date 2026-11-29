namespace Store.Application.Products.Responses;

/// <summary>One product image for the admin; no color means a general image.</summary>
public sealed record AdminImageResponse(
    int Id,
    string Url,
    int? ColorId,
    string? ColorName,
    int DisplayOrder,
    bool IsMain);
