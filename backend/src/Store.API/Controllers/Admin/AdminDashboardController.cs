using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Store.API.Authorization;
using Store.Application.Dashboard.Requests;
using Store.Application.Dashboard.Responses;
using Store.Application.Dashboard.Services;

namespace Store.API.Controllers.Admin;

/// <summary>The admin dashboard (spec FR-036–FR-038). Admins only.</summary>
[ApiController]
[Route("api/admin/dashboard")]
[Authorize(Policy = Policies.AdminOnly)]
public sealed class AdminDashboardController(AdminDashboardService dashboard) : ControllerBase
{
    [HttpGet]
    public Task<DashboardResponse> Get([FromQuery] DashboardQuery query, CancellationToken cancellationToken) =>
        dashboard.GetAsync(query, cancellationToken);
}
