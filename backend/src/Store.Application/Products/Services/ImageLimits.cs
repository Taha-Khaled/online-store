namespace Store.Application.Products.Services;

/// <summary>Upload size limits (spec FR-018, research R9).</summary>
public static class ImageLimits
{
    /// <summary>Largest accepted image: 5 MiB (5,242,880 bytes).</summary>
    public const long MaxBytes = 5L * 1024 * 1024;

    /// <summary>Request and multipart limit: the image plus room for the form's other fields and headers.</summary>
    public const long RequestLimitBytes = MaxBytes + (64 * 1024);
}
