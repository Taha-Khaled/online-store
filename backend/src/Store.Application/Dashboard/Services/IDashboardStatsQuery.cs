using Store.Application.Dashboard.Responses;

namespace Store.Application.Dashboard.Services;

/// <summary>Runs <c>dbo.sp_GetDashboardStats</c> (research R12); implemented in Infrastructure.</summary>
public interface IDashboardStatsQuery
{
    Task<DashboardStats> GetAsync(DateTime fromUtc, DateTime toUtc, int lowStockThreshold, CancellationToken cancellationToken = default);
}
