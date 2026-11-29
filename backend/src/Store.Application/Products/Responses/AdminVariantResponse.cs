namespace Store.Application.Products.Responses;

/// <summary>
/// One variant for the admin: exact stock and the <see cref="Version"/> token (the rowversion,
/// written as base64) that a stock update must send back (research R6).
/// </summary>
public sealed record AdminVariantResponse(
    int Id,
    int ColorId,
    string ColorName,
    int SizeId,
    string SizeName,
    string Sku,
    int Stock,
    byte[] Version);
