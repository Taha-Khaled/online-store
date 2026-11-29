using System.Linq.Expressions;
using Store.Application.Orders.Responses;
using Store.Domain.Entities;
using Store.Domain.Enums;

namespace Store.Application.Orders.Services;

/// <summary>
/// Order → <see cref="AdminOrderDetailsResponse"/> as one SQL projection (research R11). The next
/// statuses come from <see cref="Order.NextStatusesFrom"/>, which EF Core runs in memory on the
/// projected status because it is part of the final select.
/// </summary>
public static class AdminOrderMapping
{
    public static readonly Expression<Func<Order, AdminOrderDetailsResponse>> ToDetailsExpression = order =>
        new AdminOrderDetailsResponse(
            order.Id,
            order.OrderNumber,
            order.Status,
            order.CreatedAt,
            order.UpdatedAt,
            new AdminOrderCustomerResponse(order.User.Id, order.User.FullName, order.User.Email, order.User.Phone),
            order.ShippingName,
            order.ShippingPhone,
            order.City,
            order.AddressLine,
            order.Notes,
            order.Items
                .OrderBy(item => item.Id)
                .Select(item => new AdminOrderItemResponse(
                    item.ProductVariantId,
                    item.ProductName,
                    item.ColorName,
                    item.SizeName,
                    item.UnitPrice,
                    item.Quantity,
                    item.UnitPrice * item.Quantity))
                .ToList(),
            order.Subtotal,
            order.ShippingFee,
            order.Total,
            NextStatusNames(order.Status));

    /// <summary>The allowed next statuses of <paramref name="status"/>, as names.</summary>
    public static IReadOnlyList<string> NextStatusNames(OrderStatus status) =>
        [.. Order.NextStatusesFrom(status).Select(next => next.ToString())];
}
