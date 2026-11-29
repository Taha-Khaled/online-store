using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Store.API.Authorization;
using Store.Application.Categories.Requests;
using Store.Application.Categories.Responses;
using Store.Application.Categories.Services;

namespace Store.API.Controllers.Admin;

/// <summary>Admin categories (spec FR-026–FR-029). Admins only.</summary>
[ApiController]
[Route("api/admin/categories")]
[Authorize(Policy = Policies.AdminOnly)]
public sealed class AdminCategoriesController(AdminCategoryService categories) : ControllerBase
{
    [HttpPost]
    [ProducesResponseType<AdminCategoryResponse>(StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] CreateCategoryRequest request, CancellationToken cancellationToken)
    {
        var category = await categories.CreateAsync(request, cancellationToken);
        return Created($"/api/admin/categories/{category.Id}", category);
    }

    [HttpPut("{id:int}")]
    public Task<AdminCategoryResponse> Rename(int id, [FromBody] RenameCategoryRequest request, CancellationToken cancellationToken) =>
        categories.RenameAsync(id, request, cancellationToken);

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        await categories.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
