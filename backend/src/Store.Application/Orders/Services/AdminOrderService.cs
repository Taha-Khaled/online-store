using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Common.Validation;
using Store.Application.Orders.Requests;
using Store.Application.Orders.Responses;
using Store.Domain.Entities;
using Store.Domain.Enums;

namespace Store.Application.Orders.Services;

/// <summary>
/// All customers' orders for the admin: list with filters and details (spec FR-030, FR-031;
/// research R11). Read-only queries without tracking.
/// </summary>
public sealed class AdminOrderService(IAppDbContext db, IValidator<AdminOrderListQuery> listValidator)
{
    public async Task<PagedResponse<AdminOrderSummaryResponse>> ListAsync(
        AdminOrderListQuery query,
        CancellationToken cancellationToken = default)
    {
        var normalized = query with
        {
            Search = query.Search?.Trim(),
            From = UtcDates.Normalize(query.From),
            To = UtcDates.Normalize(query.To)
        };
        await listValidator.ValidateOrThrowAsync(normalized, cancellationToken);

        var orders = Filter(db.Orders.AsNoTracking(), normalized);
        var totalCount = await orders.CountAsync(cancellationToken);
        var totalPages = (int)Math.Ceiling(totalCount / (double)normalized.PageSize);
        var offset = (long)(normalized.Page - 1) * normalized.PageSize;
        if (offset >= totalCount)
        {
            return new PagedResponse<AdminOrderSummaryResponse>([], normalized.Page, normalized.PageSize, totalCount, totalPages);
        }

        var items = await orders
            .OrderByDescending(order => order.CreatedAt)
            .ThenByDescending(order => order.Id)
            .Skip((int)offset)
            .Take(normalized.PageSize)
            .Select(order => new AdminOrderSummaryResponse(
                order.Id,
                order.OrderNumber,
                order.Status,
                order.User.FullName,
                order.User.Email,
                order.Items.Count,
                order.Total,
                order.CreatedAt))
            .ToListAsync(cancellationToken);

        return new PagedResponse<AdminOrderSummaryResponse>(items, normalized.Page, normalized.PageSize, totalCount, totalPages);
    }

    public async Task<AdminOrderDetailsResponse> GetAsync(int orderId, CancellationToken cancellationToken = default) =>
        await db.Orders
            .AsNoTracking()
            .Where(order => order.Id == orderId)
            .Select(AdminOrderMapping.ToDetailsExpression)
            .SingleOrDefaultAsync(cancellationToken)
        ?? throw OrderNotFound();

    /// <summary>Applies the validated filters; an empty search is ignored.</summary>
    private static IQueryable<Order> Filter(IQueryable<Order> orders, AdminOrderListQuery query)
    {
        if (query.Status is not null)
        {
            var status = Enum.Parse<OrderStatus>(query.Status, ignoreCase: true);
            orders = orders.Where(order => order.Status == status);
        }

        if (!string.IsNullOrEmpty(query.Search))
        {
            var term = query.Search.ToLowerInvariant();
            orders = orders.Where(order =>
                order.OrderNumber.ToLower().Contains(term) || order.User.Email.ToLower().Contains(term));
        }

        if (query.From is { } from)
        {
            orders = orders.Where(order => order.CreatedAt >= from);
        }

        if (query.To is { } to)
        {
            orders = orders.Where(order => order.CreatedAt < to);
        }

        return orders;
    }

    private static NotFoundException OrderNotFound() => new(ErrorCodes.OrderNotFound, "This order was not found.");
}
