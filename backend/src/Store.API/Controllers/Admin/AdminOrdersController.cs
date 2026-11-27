using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Store.API.Authorization;
using Store.Application.Common;
using Store.Application.Orders.Requests;
using Store.Application.Orders.Responses;
using Store.Application.Orders.Services;

namespace Store.API.Controllers.Admin;

/// <summary>All customers' orders (spec FR-030–FR-035). Admins only.</summary>
[ApiController]
[Route("api/admin/orders")]
[Authorize(Policy = Policies.AdminOnly)]
public sealed class AdminOrdersController(AdminOrderService orders) : ControllerBase
{
    [HttpGet]
    public Task<PagedResponse<AdminOrderSummaryResponse>> List([FromQuery] AdminOrderListQuery query, CancellationToken cancellationToken) =>
        orders.ListAsync(query, cancellationToken);

    [HttpGet("{id:int}")]
    public Task<AdminOrderDetailsResponse> Get(int id, CancellationToken cancellationToken) =>
        orders.GetAsync(id, cancellationToken);

    [HttpPatch("{id:int}/status")]
    public Task<AdminOrderDetailsResponse> ChangeStatus(int id, [FromBody] ChangeOrderStatusRequest request, CancellationToken cancellationToken) =>
        orders.ChangeStatusAsync(id, request, cancellationToken);
}
