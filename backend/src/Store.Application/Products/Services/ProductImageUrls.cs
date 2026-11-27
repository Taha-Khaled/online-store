namespace Store.Application.Products.Services;

/// <summary>
/// Public URLs of uploaded images (spec FR-019, FR-024). Seed images live under
/// <c>/images/products/</c>, uploads under <see cref="UploadsPrefix"/>; only uploads are ever deleted from disk.
/// </summary>
public static class ProductImageUrls
{
    public const string UploadsRequestPath = "/images/uploads";

    public const string UploadsPrefix = UploadsRequestPath + "/";

    public static string ForUpload(string fileName) => UploadsPrefix + fileName;

    public static bool IsUploaded(string url) => url.StartsWith(UploadsPrefix, StringComparison.Ordinal);

    /// <summary>The stored file name of an uploaded image's URL.</summary>
    public static string FileName(string url) =>
        IsUploaded(url) ? url[UploadsPrefix.Length..] : throw new ArgumentException("Not an uploaded image URL.", nameof(url));
}
