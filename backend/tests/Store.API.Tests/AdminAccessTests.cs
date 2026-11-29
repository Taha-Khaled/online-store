using System.Net;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using Shouldly;
using Store.API.Controllers.Admin;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>
/// US7 and AC 1 (research R2): every admin endpoint refuses anonymous callers (401
/// <c>unauthorized</c>) and customers (403 <c>forbidden</c>). The endpoint list is checked against
/// the admin actions found by reflection, so a new endpoint cannot be left out. The class-level
/// policy itself is guarded by <see cref="AdminControllerPolicyTests"/>.
/// </summary>
public partial class AdminAccessTests(StoreApiFactory factory) : IClassFixture<StoreApiFactory>
{
    private const string NameBody = """{ "name": "Access Test" }""";
    private const string ProductBody = """{ "name": "Access Test", "price": 100, "categoryId": 4, "isFeatured": false }""";

    /// <summary>All 19 admin endpoints of contracts/api.md, with a valid-looking body where one is needed.</summary>
    public static TheoryData<string, string, string?> Endpoints => new()
    {
        { "GET", "/api/admin/lookups", null },
        { "GET", "/api/admin/products", null },
        { "GET", "/api/admin/products/1", null },
        { "POST", "/api/admin/products", ProductBody },
        { "PUT", "/api/admin/products/1", ProductBody },
        { "PATCH", "/api/admin/products/1/status", """{ "active": false }""" },
        { "POST", "/api/admin/products/1/variants", """{ "colorId": 1, "sizeId": 1, "stock": 1 }""" },
        { "PUT", "/api/admin/variants/1", """{ "stock": 1, "version": "AAAAAAAAB9E=" }""" },
        { "DELETE", "/api/admin/variants/1", null },
        { "POST", "/api/admin/products/1/images", "multipart" },
        { "PATCH", "/api/admin/images/1", """{ "isMain": true }""" },
        { "DELETE", "/api/admin/images/1", null },
        { "POST", "/api/admin/categories", NameBody },
        { "PUT", "/api/admin/categories/1", NameBody },
        { "DELETE", "/api/admin/categories/1", null },
        { "GET", "/api/admin/orders", null },
        { "GET", "/api/admin/orders/1", null },
        { "PATCH", "/api/admin/orders/1/status", """{ "status": "Confirmed" }""" },
        { "GET", "/api/admin/dashboard", null }
    };

    [Theory]
    [MemberData(nameof(Endpoints))]
    public async Task NoToken_Returns401Unauthorized(string method, string path, string? body)
    {
        using var client = factory.CreateClient();

        var response = await client.SendAsync(CreateRequest(method, path, body));

        response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        (await response.ReadErrorAsync()).Code.ShouldBe("unauthorized");
    }

    [Theory]
    [MemberData(nameof(Endpoints))]
    public async Task CustomerToken_Returns403Forbidden(string method, string path, string? body)
    {
        using var client = await factory.LoginDemoCustomerAsync();

        var response = await client.SendAsync(CreateRequest(method, path, body));

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        var error = await response.ReadErrorAsync();
        error.Code.ShouldBe("forbidden");
        error.Message.ShouldNotBeNullOrWhiteSpace();
    }

    [Fact]
    public void EndpointList_MatchesEveryAdminActionFoundByReflection()
    {
        var listed = Endpoints.Select(row => $"{row[0]} {NumericSegment().Replace(((string)row[1]).TrimStart('/'), "{}")}");

        var actions = typeof(AdminProductsController).Assembly.GetTypes()
            .Where(type => type.Namespace == typeof(AdminProductsController).Namespace && typeof(ControllerBase).IsAssignableFrom(type))
            .SelectMany(ActionRoutes);

        listed.Order().ShouldBe(actions.Order());
        Endpoints.Count().ShouldBe(19);
    }

    [Fact]
    public async Task UploadedImages_StayPublic()
    {
        var fileName = $"{Guid.NewGuid():N}.png";
        Directory.CreateDirectory(factory.UploadsPath);
        await File.WriteAllBytesAsync(Path.Combine(factory.UploadsPath, fileName), TestImages.Png(256));
        using var client = factory.CreateClient();

        var response = await client.GetAsync($"/images/uploads/{fileName}");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    /// <summary>"METHOD route" for each action, with route parameters written as <c>{}</c>.</summary>
    private static IEnumerable<string> ActionRoutes(Type controller)
    {
        var prefix = controller.GetCustomAttribute<RouteAttribute>()!.Template;
        return controller.GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
            .SelectMany(action => action.GetCustomAttributes<HttpMethodAttribute>())
            .SelectMany(attribute => attribute.HttpMethods.Select(method =>
            {
                var route = string.IsNullOrEmpty(attribute.Template) ? prefix : $"{prefix}/{attribute.Template}";
                return $"{method} {RouteParameter().Replace(route, "{}")}";
            }));
    }

    private static HttpRequestMessage CreateRequest(string method, string path, string? body) =>
        new(new HttpMethod(method), path) { Content = CreateContent(body) };

    private static HttpContent? CreateContent(string? body) => body switch
    {
        null => null,
        "multipart" => new MultipartFormDataContent { { new ByteArrayContent(TestImages.Png(256)), "file", "access.png" } },
        _ => new StringContent(body, Encoding.UTF8, "application/json")
    };

    [GeneratedRegex(@"(?<=/)\d+(?=/|$)")]
    private static partial Regex NumericSegment();

    [GeneratedRegex(@"\{[^}]+\}")]
    private static partial Regex RouteParameter();
}
