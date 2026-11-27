using Microsoft.AspNetCore.Mvc.Filters;
using Store.Application.Common.Errors;
using Store.Application.Products.Services;

namespace Store.API.Filters;

/// <summary>
/// Reads the multipart form before model binding (004 research R9). A body cut off by the request
/// or multipart size limit becomes 400 <c>invalidImage</c> instead of a generic error. Runs after
/// the framework's <c>[RequestSizeLimit]</c> / <c>[RequestFormLimits]</c> filters (order 900), so
/// their limits apply. Requests that are not forms are left to the <c>[Consumes]</c> check.
/// </summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class ImageUploadLimitFilter : Attribute, IAsyncResourceFilter, IOrderedFilter
{
    public int Order => 1000;

    public async Task OnResourceExecutionAsync(ResourceExecutingContext context, ResourceExecutionDelegate next)
    {
        var request = context.HttpContext.Request;
        if (request.HasFormContentType)
        {
            await ReadFormAsync(request, context.HttpContext.RequestAborted);
        }

        await next();
    }

    private static async Task ReadFormAsync(HttpRequest request, CancellationToken cancellationToken)
    {
        try
        {
            await request.ReadFormAsync(cancellationToken);
        }
        catch (Exception exception) when (exception is InvalidDataException or BadHttpRequestException)
        {
            throw new BadRequestException(ErrorCodes.InvalidImage, AdminImageService.InvalidImageMessage);
        }
    }
}
