using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Options;
using Store.Application.Products.Services;
using Store.Infrastructure.Storage;

namespace Store.API.Extensions;

public static class UploadedImagesExtensions
{
    public const string RequestPath = ProductImageUrls.UploadsRequestPath;

    private static readonly Dictionary<string, string> ImageContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".jpg"] = "image/jpeg",
        [".png"] = "image/png",
        [".webp"] = "image/webp"
    };

    /// <summary>
    /// Serves the uploads folder publicly at <c>/images/uploads</c> (004 research R9): only JPEG,
    /// PNG and WebP files, no directory browsing, and <c>X-Content-Type-Options: nosniff</c> so a
    /// browser never runs a file as anything but an image. Creates the folder when missing.
    /// </summary>
    public static WebApplication UseUploadedImages(this WebApplication app)
    {
        var uploadsPath = app.Services.GetRequiredService<IOptions<UploadsOptions>>().Value.Path
            ?? throw new InvalidOperationException("The uploads folder ('Uploads:Path') is not configured.");
        Directory.CreateDirectory(uploadsPath);

        app.UseStaticFiles(new StaticFileOptions
        {
            FileProvider = new PhysicalFileProvider(uploadsPath),
            RequestPath = RequestPath,
            ContentTypeProvider = new FileExtensionContentTypeProvider(ImageContentTypes),
            ServeUnknownFileTypes = false,
            OnPrepareResponse = context => context.Context.Response.Headers.XContentTypeOptions = "nosniff"
        });

        return app;
    }
}
