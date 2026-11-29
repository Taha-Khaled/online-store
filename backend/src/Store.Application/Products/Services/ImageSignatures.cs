namespace Store.Application.Products.Services;

/// <summary>
/// Detects an image type from the file's first bytes, never from its name or declared content type
/// (spec FR-018, research R9). Only JPEG, PNG and WebP are recognized.
/// </summary>
public static class ImageSignatures
{
    /// <summary>Bytes needed to recognize every supported type (WebP needs 12).</summary>
    public const int HeaderLength = 12;

    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF];
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    private static readonly byte[] Riff = "RIFF"u8.ToArray();
    private static readonly byte[] Webp = "WEBP"u8.ToArray();

    /// <summary>The file extension for the detected type (<c>.jpg</c>, <c>.png</c>, <c>.webp</c>), or null.</summary>
    public static string? Detect(ReadOnlySpan<byte> header)
    {
        if (header.StartsWith(Jpeg))
        {
            return ".jpg";
        }

        if (header.StartsWith(Png))
        {
            return ".png";
        }

        return IsWebp(header) ? ".webp" : null;
    }

    /// <summary>WebP is a RIFF container: <c>RIFF</c>, a 4-byte size, then <c>WEBP</c>.</summary>
    private static bool IsWebp(ReadOnlySpan<byte> header) =>
        header.Length >= HeaderLength && header.StartsWith(Riff) && header[8..HeaderLength].SequenceEqual(Webp);
}
