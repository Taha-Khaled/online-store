namespace Store.Application.Products.Requests;

/// <summary>
/// Body of <c>PUT /api/admin/variants/{id}</c> (spec FR-015): the new stock and the
/// <see cref="Version"/> token (base64 rowversion) the admin loaded it with (research R6).
/// </summary>
public sealed record UpdateVariantStockRequest(int? Stock, byte[]? Version);
