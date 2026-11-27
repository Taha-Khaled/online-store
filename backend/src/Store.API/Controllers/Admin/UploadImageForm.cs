namespace Store.API.Controllers.Admin;

/// <summary>The multipart fields of an image upload (contracts/api.md "POST /api/admin/products/{id}/images").</summary>
public sealed class UploadImageForm
{
    public IFormFile? File { get; set; }

    public int? ColorId { get; set; }

    public bool? IsMain { get; set; }
}
