using System.Text;
using Shouldly;
using Store.Application.Products.Services;

namespace Store.Infrastructure.Tests.Catalog;

/// <summary>Spec FR-018, research R9: the image type comes from the file's first bytes only.</summary>
public class ImageSignaturesTests
{
    public static TheoryData<byte[], string> Images => new()
    {
        { [0xFF, 0xD8, 0xFF, 0xE0, 0, 0, 0, 0, 0, 0, 0, 0], ".jpg" },
        { [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D], ".png" },
        { [.. "RIFF"u8, 0x24, 0, 0, 0, .. "WEBP"u8], ".webp" }
    };

    public static TheoryData<byte[]> NotImages => new()
    {
        { [.. "RIFF"u8, 0x24, 0, 0, 0, .. "WAVE"u8] },
        { Encoding.UTF8.GetBytes("Just some text, not a picture.") },
        { [.. "GIF89a"u8, 0, 0, 0, 0, 0, 0] },
        { [.. "RIFF"u8, 0, 0, 0, 0, .. "WEB"u8] },
        { [0xFF, 0xD8] },
        { [] }
    };

    [Theory]
    [MemberData(nameof(Images))]
    public void SupportedImage_IsDetectedWithItsExtension(byte[] header, string extension)
    {
        ImageSignatures.Detect(header).ShouldBe(extension);
    }

    [Theory]
    [MemberData(nameof(NotImages))]
    public void AnythingElse_IsNotDetected(byte[] header)
    {
        ImageSignatures.Detect(header).ShouldBeNull();
    }

    [Fact]
    public void Limits_Are5MiB_WithRoomForTheForm()
    {
        ImageLimits.MaxBytes.ShouldBe(5_242_880);
        ImageLimits.RequestLimitBytes.ShouldBeGreaterThan(ImageLimits.MaxBytes);
    }

    [Fact]
    public void UploadUrls_AreRecognizedAndMapToTheirFileName()
    {
        var url = ProductImageUrls.ForUpload("abc.png");

        url.ShouldBe("/images/uploads/abc.png");
        ProductImageUrls.IsUploaded(url).ShouldBeTrue();
        ProductImageUrls.FileName(url).ShouldBe("abc.png");
    }

    [Fact]
    public void SeedUrls_AreNotUploads()
    {
        const string seedUrl = "/images/products/classic-cotton-t-shirt-black.jpg";

        ProductImageUrls.IsUploaded(seedUrl).ShouldBeFalse();
        Should.Throw<ArgumentException>(() => ProductImageUrls.FileName(seedUrl));
    }
}
