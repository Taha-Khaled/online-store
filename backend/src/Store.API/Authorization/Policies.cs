using Store.Domain.Enums;

namespace Store.API.Authorization;

/// <summary>Authorization policies (003 research R2, 004 research R2).</summary>
public static class Policies
{
    /// <summary>Logged-in users with role Customer only: no token → 401, other roles → 403.</summary>
    public const string CustomerOnly = "CustomerOnly";

    /// <summary>Logged-in users with role Admin only: no token → 401, other roles → 403. Every admin controller uses it.</summary>
    public const string AdminOnly = "AdminOnly";

    public static IServiceCollection AddStorePolicies(this IServiceCollection services)
    {
        services.AddAuthorizationBuilder()
            .AddPolicy(CustomerOnly, policy => policy.RequireAuthenticatedUser().RequireRole(nameof(Role.Customer)))
            .AddPolicy(AdminOnly, policy => policy.RequireAuthenticatedUser().RequireRole(nameof(Role.Admin)));

        return services;
    }
}
