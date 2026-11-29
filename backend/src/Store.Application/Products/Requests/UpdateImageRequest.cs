namespace Store.Application.Products.Requests;

/// <summary>Body of <c>PATCH /api/admin/images/{id}</c> (spec FR-023): at least one of the two fields.</summary>
public sealed record UpdateImageRequest(bool? IsMain, int? DisplayOrder);
