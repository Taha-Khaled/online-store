using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Store.API.Authorization;
using Store.Application.Products.Requests;
using Store.Application.Products.Responses;
using Store.Application.Products.Services;

namespace Store.API.Controllers.Admin;

/// <summary>Admin variants (spec FR-013–FR-016). Admins only.</summary>
[ApiController]
[Route("api/admin")]
[Authorize(Policy = Policies.AdminOnly)]
public sealed class AdminVariantsController(AdminVariantService variants) : ControllerBase
{
    [HttpPost("products/{productId:int}/variants")]
    [ProducesResponseType<AdminVariantResponse>(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(int productId, [FromBody] CreateVariantRequest request, CancellationToken cancellationToken)
    {
        var variant = await variants.CreateAsync(productId, request, cancellationToken);
        return Created($"/api/admin/products/{productId}", variant);
    }

    [HttpPut("variants/{id:int}")]
    public Task<AdminVariantResponse> SetStock(int id, [FromBody] UpdateVariantStockRequest request, CancellationToken cancellationToken) =>
        variants.SetStockAsync(id, request, cancellationToken);

    [HttpDelete("variants/{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        await variants.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
