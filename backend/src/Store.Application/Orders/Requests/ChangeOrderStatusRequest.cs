namespace Store.Application.Orders.Requests;

/// <summary>The status to move an order to, as a status name (contracts/api.md "PATCH /api/admin/orders/{id}/status").</summary>
public sealed record ChangeOrderStatusRequest(string? Status);
