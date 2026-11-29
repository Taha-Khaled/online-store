using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Store.Application.Common;
using Store.Application.Dashboard.Responses;
using Store.Application.Dashboard.Services;

namespace Store.Infrastructure.Dashboard;

/// <summary>
/// Calls <c>dbo.sp_GetDashboardStats</c> (001 contract; research R12). The interpolated values are
/// sent as parameters (constitution III). <c>ToListAsync</c> without other operators, because an
/// <c>EXEC</c> cannot be composed; the procedure returns one row with one JSON object.
/// </summary>
public sealed class DashboardStatsQuery(IAppDbContext db) : IDashboardStatsQuery
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<DashboardStats> GetAsync(DateTime fromUtc, DateTime toUtc, int lowStockThreshold, CancellationToken cancellationToken = default)
    {
        var rows = await db.Database
            .SqlQuery<string>($"EXEC dbo.sp_GetDashboardStats @FromUtc = {fromUtc}, @ToUtc = {toUtc}, @LowStockThreshold = {lowStockThreshold}")
            .ToListAsync(cancellationToken);

        return JsonSerializer.Deserialize<DashboardStats>(rows.Single(), JsonOptions)
            ?? throw new InvalidOperationException("sp_GetDashboardStats returned no JSON object.");
    }
}
