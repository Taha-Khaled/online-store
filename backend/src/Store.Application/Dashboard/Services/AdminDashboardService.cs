using FluentValidation;
using Microsoft.Extensions.Options;
using Store.Application.Common;
using Store.Application.Common.Validation;
using Store.Application.Dashboard.Requests;
using Store.Application.Dashboard.Responses;

namespace Store.Application.Dashboard.Services;

/// <summary>
/// The admin dashboard (spec FR-036–FR-038; research R12). Missing range values default to the
/// last <see cref="DefaultDays"/> days ending now; the low-stock threshold comes from
/// <c>Shop:LowStockThreshold</c>, never from the request.
/// </summary>
public sealed class AdminDashboardService(
    IDashboardStatsQuery statsQuery,
    IValidator<DashboardRange> rangeValidator,
    IOptions<ShopOptions> shopOptions,
    TimeProvider timeProvider)
{
    public const int DefaultDays = 30;

    public async Task<DashboardResponse> GetAsync(DashboardQuery query, CancellationToken cancellationToken = default)
    {
        var range = Resolve(query);
        await rangeValidator.ValidateOrThrowAsync(range, cancellationToken);

        var stats = await statsQuery.GetAsync(range.From, range.To, shopOptions.Value.LowStockThreshold, cancellationToken);
        return new DashboardResponse(
            range.From,
            range.To,
            stats.TotalRevenue,
            stats.TotalOrders,
            stats.OrdersByStatus,
            stats.BestSellers,
            stats.LowStockVariants);
    }

    /// <summary>UTC values; <c>to</c> defaults to now and <c>from</c> to <c>to</c> − 30 days.</summary>
    private DashboardRange Resolve(DashboardQuery query)
    {
        var to = UtcDates.Normalize(query.To) ?? timeProvider.GetUtcNow().UtcDateTime;
        var from = UtcDates.Normalize(query.From) ?? to.AddDays(-DefaultDays);
        return new DashboardRange(from, to);
    }
}
