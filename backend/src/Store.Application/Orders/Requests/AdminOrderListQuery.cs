namespace Store.Application.Orders.Requests;

/// <summary>
/// Filters and paging for the admin order list (contracts/api.md "GET /api/admin/orders"). Status is
/// a status name; <see cref="From"/> is inclusive and <see cref="To"/> exclusive, both UTC.
/// </summary>
public sealed record AdminOrderListQuery
{
    public const int DefaultPageSize = 20;

    public string? Status { get; init; }

    public string? Search { get; init; }

    public DateTime? From { get; init; }

    public DateTime? To { get; init; }

    public int Page { get; init; } = 1;

    public int PageSize { get; init; } = DefaultPageSize;
}
