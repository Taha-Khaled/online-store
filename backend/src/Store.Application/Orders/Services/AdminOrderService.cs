using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Common.Validation;
using Store.Application.Orders.Requests;
using Store.Application.Orders.Responses;
using Store.Domain.Entities;
using Store.Domain.Enums;

namespace Store.Application.Orders.Services;

/// <summary>
/// All customers' orders for the admin: list with filters, details and status changes (spec
/// FR-030–FR-035; research R11). A status change follows the order's transition table, runs in
/// <see cref="ConcurrencyRetry"/> guarded by the order's rowversion, and a cancel returns the stock.
/// </summary>
public sealed class AdminOrderService(
    IAppDbContext db,
    IValidator<AdminOrderListQuery> listValidator,
    IValidator<ChangeOrderStatusRequest> statusValidator,
    TimeProvider timeProvider,
    ILogger<AdminOrderService> logger)
{
    /// <summary>The domain method for each reachable status; Pending is never a target.</summary>
    private static readonly IReadOnlyDictionary<OrderStatus, Action<Order, DateTime>> Moves =
        new Dictionary<OrderStatus, Action<Order, DateTime>>
        {
            [OrderStatus.Confirmed] = (order, now) => order.Confirm(now),
            [OrderStatus.Shipped] = (order, now) => order.Ship(now),
            [OrderStatus.Delivered] = (order, now) => order.Deliver(now),
            [OrderStatus.Cancelled] = (order, now) => order.Cancel(now)
        };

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

    public async Task<AdminOrderDetailsResponse> ChangeStatusAsync(
        int orderId,
        ChangeOrderStatusRequest request,
        CancellationToken cancellationToken = default)
    {
        await statusValidator.ValidateOrThrowAsync(request, cancellationToken);
        var target = Enum.Parse<OrderStatus>(request.Status!, ignoreCase: true);

        var attempt = 0;
        await ConcurrencyRetry.RunAsync(
            db,
            token => ChangeStatusOnceAsync(orderId, target, ++attempt, token),
            () => OrderConflict(orderId, target),
            cancellationToken);

        return await GetAsync(orderId, cancellationToken);
    }

    /// <summary>
    /// One attempt; runs inside the transaction opened by <see cref="ConcurrencyRetry"/>. Each attempt
    /// re-reads the order, so a change committed by another request is checked against the table again.
    /// </summary>
    private async Task<bool> ChangeStatusOnceAsync(int orderId, OrderStatus target, int attempt, CancellationToken cancellationToken)
    {
        IQueryable<Order> orders = target == OrderStatus.Cancelled
            ? db.Orders.Include(order => order.Items).ThenInclude(item => item.ProductVariant)
            : db.Orders;
        var order = await orders.SingleOrDefaultAsync(candidate => candidate.Id == orderId, cancellationToken)
            ?? throw OrderNotFound();

        var from = order.Status;
        if (!order.AllowedNextStatuses().Contains(target))
        {
            throw InvalidTransition(order, target);
        }

        Moves[target](order, timeProvider.GetUtcNow().UtcDateTime);
        if (target == OrderStatus.Cancelled)
        {
            ReturnStock(order);
        }

        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation(
            "Order {OrderId} {OrderNumber} moved from {OldStatus} to {NewStatus} by the admin on attempt {Attempt}",
            order.Id,
            order.OrderNumber,
            from,
            target,
            attempt);
        return true;
    }

    /// <summary>Cancel returns each line's quantity, like the customer cancel (data-model.md).</summary>
    private static void ReturnStock(Order order)
    {
        foreach (var item in order.Items)
        {
            item.ProductVariant.Restock(item.Quantity);
        }
    }

    private ConflictException InvalidTransition(Order order, OrderStatus target)
    {
        logger.LogInformation(
            "Status change of order {OrderId} {OrderNumber} from {OldStatus} to {NewStatus} refused: not allowed",
            order.Id,
            order.OrderNumber,
            order.Status,
            target);
        return new ConflictException(
            ErrorCodes.InvalidStatusTransition,
            $"An order in status {order.Status} cannot move to {target}.",
            new { status = order.Status.ToString(), allowedNextStatuses = AdminOrderMapping.NextStatusNames(order.Status) });
    }

    private ConflictException OrderConflict(int orderId, OrderStatus target)
    {
        logger.LogWarning(
            "Status change of order {OrderId} to {NewStatus} gave up after {Attempts} conflicting attempts",
            orderId,
            target,
            ConcurrencyRetry.MaxAttempts);
        return new ConflictException(ErrorCodes.OrderConflict, "The order could not be updated right now. Please try again.");
    }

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
