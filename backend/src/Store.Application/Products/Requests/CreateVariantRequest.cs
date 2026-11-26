namespace Store.Application.Products.Requests;

/// <summary>Body of <c>POST /api/admin/products/{id}/variants</c> (spec FR-013).</summary>
public sealed record CreateVariantRequest(int ColorId, int SizeId, int? Stock);
