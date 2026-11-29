namespace Store.Application.Dashboard.Requests;

/// <summary>
/// Query of <c>GET /api/admin/dashboard</c> (spec FR-036): <see cref="From"/> inclusive, <see cref="To"/>
/// exclusive. Missing values default to the last 30 days ending now.
/// </summary>
public sealed record DashboardQuery
{
    public DateTime? From { get; init; }

    public DateTime? To { get; init; }
}

/// <summary>The range the dashboard is computed for, after defaults and UTC normalization (research R12).</summary>
public sealed record DashboardRange(DateTime From, DateTime To);
