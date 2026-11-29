using System.Net;
using Shouldly;
using Store.API.Tests.Fixtures;

namespace Store.API.Tests;

/// <summary>004 research R2: the AdminOnly policy on a test-only action (admin endpoints: AdminAccessTests).</summary>
public class AdminPolicyTests(ErrorTestApiFactory factory) : IClassFixture<ErrorTestApiFactory>
{
    private const string Path = "/api/test-errors/admin-only";

    [Fact]
    public async Task NoToken_Returns401()
    {
        using var client = factory.CreateClient();

        var response = await client.GetAsync(Path);

        response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        (await response.ReadErrorAsync()).Code.ShouldBe("unauthorized");
    }

    [Fact]
    public async Task CustomerToken_Returns403Forbidden()
    {
        using var client = await factory.LoginDemoCustomerAsync();

        var response = await client.GetAsync(Path);

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        (await response.ReadErrorAsync()).Code.ShouldBe("forbidden");
    }

    [Fact]
    public async Task AdminToken_IsAllowed()
    {
        using var client = await factory.LoginAdminAsync();

        var response = await client.GetAsync(Path);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
    }
}
