namespace Store.Infrastructure.Storage;

/// <summary>
/// The "Uploads" configuration section (004 research R9). <see cref="Path"/> defaults to
/// <c>&lt;ContentRoot&gt;/Uploads</c> (set by the API); production points it outside the deployed files.
/// </summary>
public sealed class UploadsOptions
{
    public const string SectionName = "Uploads";

    public string? Path { get; set; }
}
