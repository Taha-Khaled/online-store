namespace Store.Application.Products.Requests;

/// <summary>
/// One uploaded image (spec FR-017), mapped from the multipart form by the API so Application has no
/// ASP.NET dependency. <see cref="Content"/> must be seekable: the type is read from its first bytes
/// and the stream is then rewound to store the whole file.
/// </summary>
public sealed record UploadImageRequest(Stream Content, long Length, int? ColorId, bool IsMain);
