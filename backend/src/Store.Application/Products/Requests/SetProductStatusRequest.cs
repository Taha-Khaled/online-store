namespace Store.Application.Products.Requests;

/// <summary>Body of <c>PATCH /api/admin/products/{id}/status</c>: true activates, false deactivates.</summary>
public sealed record SetProductStatusRequest(bool? Active);
