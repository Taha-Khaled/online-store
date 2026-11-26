using System.Net.Http.Headers;

namespace Store.API.Tests.Fixtures;

/// <summary>
/// Helpers for the 004 admin tests. Log in with <see cref="ShoppingClient.LoginAdminAsync"/>; JSON calls
/// use <c>PostAsJsonAsync</c> / <c>PutAsJsonAsync</c> / <c>PatchAsJsonAsync</c>, and error details
/// <see cref="CartRecords.ReadErrorDetailsAsync"/>.
/// </summary>
public static class AdminClient
{
    /// <summary>Reads a successful JSON response; fails with the status and body otherwise.</summary>
    public static async Task<T> ReadOkAsync<T>(this HttpResponseMessage response)
    {
        if (!response.IsSuccessStatusCode)
        {
            var body = await response.Content.ReadAsStringAsync();
            throw new InvalidOperationException($"Expected success but got {(int)response.StatusCode}: {body}");
        }

        return await response.ReadJsonAsync<T>();
    }

    /// <summary>Uploads one image as multipart form data (contracts/api.md "POST /api/admin/products/{id}/images").</summary>
    public static Task<HttpResponseMessage> UploadImageAsync(
        this HttpClient client,
        int productId,
        byte[] content,
        string fileName,
        int? colorId = null,
        bool? isMain = null)
    {
        var form = new MultipartFormDataContent();
        var file = new ByteArrayContent(content);
        file.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        form.Add(file, "file", fileName);
        if (colorId is not null)
        {
            form.Add(new StringContent(colorId.Value.ToString(System.Globalization.CultureInfo.InvariantCulture)), "colorId");
        }

        if (isMain is not null)
        {
            form.Add(new StringContent(isMain.Value ? "true" : "false"), "isMain");
        }

        return client.PostAsync($"/api/admin/products/{productId}/images", form);
    }
}
