using System.Text;

namespace Store.API.Tests.Fixtures;

/// <summary>
/// Image payloads built in code (004 research R16): the type's signature followed by padding to the
/// requested size. The API only checks the signature, so no binary test files are needed.
/// </summary>
public static class TestImages
{
    private static readonly byte[] PngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    private static readonly byte[] JpegSignature = [0xFF, 0xD8, 0xFF, 0xE0];
    private static readonly byte[] WebpSignature = [.. "RIFF"u8, 0x24, 0, 0, 0, .. "WEBP"u8];

    public static byte[] Png(int size) => Pad(PngSignature, size);

    public static byte[] Jpeg(int size) => Pad(JpegSignature, size);

    public static byte[] Webp(int size) => Pad(WebpSignature, size);

    public static byte[] Text() => Encoding.UTF8.GetBytes("This is a text file renamed to .jpg, not an image.");

    private static byte[] Pad(byte[] signature, int size)
    {
        var bytes = new byte[size];
        signature.CopyTo(bytes, 0);
        for (var index = signature.Length; index < size; index++)
        {
            bytes[index] = (byte)(index % 251);
        }

        return bytes;
    }
}
