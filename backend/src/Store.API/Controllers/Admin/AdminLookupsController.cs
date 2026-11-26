using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Store.API.Authorization;
using Store.Application.Lookups.Responses;
using Store.Application.Lookups.Services;

namespace Store.API.Controllers.Admin;

/// <summary>Lookups for admin forms (spec FR-003). Admins only.</summary>
[ApiController]
[Route("api/admin/lookups")]
[Authorize(Policy = Policies.AdminOnly)]
public sealed class AdminLookupsController(AdminLookupService lookups) : ControllerBase
{
    [HttpGet]
    public Task<LookupsResponse> Get(CancellationToken cancellationToken) => lookups.GetAsync(cancellationToken);
}
