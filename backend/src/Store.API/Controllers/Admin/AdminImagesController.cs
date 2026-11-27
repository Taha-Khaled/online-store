using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Store.API.Authorization;
using Store.API.Filters;
using Store.Application.Products.Requests;
using Store.Application.Products.Responses;
using Store.Application.Products.Services;

namespace Store.API.Controllers.Admin;

/// <summary>Admin product images (spec FR-017–FR-025). Admins only.</summary>
[ApiController]
[Route("api/admin")]
[Authorize(Policy = Policies.AdminOnly)]
public sealed class AdminImagesController(AdminImageService images) : ControllerBase
{
    /// <summary>Uploads one image; the size limits cut off huge bodies while they are read (research R9).</summary>
    [HttpPost("products/{productId:int}/images")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(ImageLimits.RequestLimitBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = ImageLimits.RequestLimitBytes)]
    [ImageUploadLimitFilter]
    [ProducesResponseType<AdminImageResponse>(StatusCodes.Status201Created)]
    public async Task<IActionResult> Upload(int productId, [FromForm] UploadImageForm form, CancellationToken cancellationToken)
    {
        await using var content = form.File?.OpenReadStream() ?? Stream.Null;
        var request = new UploadImageRequest(content, form.File?.Length ?? 0, form.ColorId, form.IsMain ?? false);
        var image = await images.UploadAsync(productId, request, cancellationToken);
        return Created($"/api/admin/products/{productId}", image);
    }
}
