using System.Text.Json.Serialization;
using Store.Domain.Enums;

namespace Store.Application.Orders.Responses;

/// <summary>
/// One order as the admin sees it (contracts/api.md "AdminOrderDetails"): the customer's account
/// details plus the stored order, and the statuses it may move to next, as names.
/// </summary>
public sealed record AdminOrderDetailsResponse(
    int Id,
    string OrderNumber,
    [property: JsonConverter(typeof(JsonStringEnumConverter<OrderStatus>))] OrderStatus Status,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    AdminOrderCustomerResponse Customer,
    string ShippingName,
    string ShippingPhone,
    string City,
    string AddressLine,
    string? Notes,
    IReadOnlyList<AdminOrderItemResponse> Items,
    decimal Subtotal,
    decimal ShippingFee,
    decimal Total,
    IReadOnlyList<string> AllowedNextStatuses);

/// <summary>The account that placed the order.</summary>
public sealed record AdminOrderCustomerResponse(int Id, string FullName, string Email, string Phone);

/// <summary>An order line as stored at checkout (snapshot fields).</summary>
public sealed record AdminOrderItemResponse(
    int ProductVariantId,
    string ProductName,
    string ColorName,
    string SizeName,
    decimal UnitPrice,
    int Quantity,
    decimal LineTotal);
