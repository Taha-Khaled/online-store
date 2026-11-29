using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using Shouldly;
using Store.API.Authorization;
using Store.API.Controllers;

namespace Store.API.Tests;

/// <summary>
/// 004 research R2: every admin controller carries the AdminOnly policy. Runs on every build, so a
/// new admin controller without the policy (or outside <c>Controllers/Admin</c>) fails in its own
/// commit. The 401/403 behavior of each endpoint is covered by AdminAccessTests.
/// </summary>
public class AdminControllerPolicyTests
{
    private const string AdminNamespace = "Store.API.Controllers.Admin";
    private const string AdminRoutePrefix = "api/admin";

    [Fact]
    public void ApiAssembly_AdminControllersAreProtected()
    {
        var controllers = typeof(AuthController).Assembly.GetTypes().Where(IsController);

        controllers.SelectMany(FindViolations).ShouldBeEmpty();
    }

    [Fact]
    public void Guard_ReportsAdminControllerWithoutPolicy()
    {
        FindViolations(typeof(UnprotectedAdminController)).ShouldNotBeEmpty();
    }

    [Fact]
    public void Guard_ReportsAdminRouteOutsideAdminNamespace()
    {
        FindViolations(typeof(MisplacedAdminController))
            .ShouldContain(violation => violation.Contains("outside " + AdminNamespace));
    }

    private static bool IsController(Type type) =>
        type is { IsClass: true, IsAbstract: false } && typeof(ControllerBase).IsAssignableFrom(type);

    private static IEnumerable<string> FindViolations(Type controller)
    {
        var routes = RoutesOf(controller).ToList();
        var inAdminNamespace = controller.Namespace == AdminNamespace;
        var hasAdminRoute = routes.Any(IsAdminRoute);

        if (hasAdminRoute && !inAdminNamespace)
        {
            yield return $"{controller.Name} has an {AdminRoutePrefix} route but is outside {AdminNamespace}.";
        }

        if (!inAdminNamespace && !hasAdminRoute)
        {
            yield break;
        }

        if (!HasAdminOnlyPolicy(controller))
        {
            yield return $"{controller.Name} lacks [Authorize(Policy = Policies.AdminOnly)] at class level.";
        }

        if (AllowsAnonymous(controller))
        {
            yield return $"{controller.Name} allows anonymous access.";
        }

        foreach (var route in routes.Where(route => !IsAdminRoute(route)))
        {
            yield return $"{controller.Name} has route '{route}' outside {AdminRoutePrefix}.";
        }
    }

    private static bool HasAdminOnlyPolicy(Type controller) =>
        controller.GetCustomAttributes<AuthorizeAttribute>(inherit: true).Any(attribute => attribute.Policy == Policies.AdminOnly);

    private static bool AllowsAnonymous(Type controller) =>
        controller.IsDefined(typeof(AllowAnonymousAttribute), inherit: true)
        || ActionsOf(controller).Any(action => action.IsDefined(typeof(AllowAnonymousAttribute), inherit: true));

    private static bool IsAdminRoute(string route) =>
        route.Equals(AdminRoutePrefix, StringComparison.OrdinalIgnoreCase)
        || route.StartsWith(AdminRoutePrefix + "/", StringComparison.OrdinalIgnoreCase);

    private static IEnumerable<MethodInfo> ActionsOf(Type controller) =>
        controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
            .Where(method => !method.IsSpecialName && !method.IsDefined(typeof(NonActionAttribute)));

    /// <summary>Every full route template of the controller's actions (class prefix + action template).</summary>
    private static IEnumerable<string> RoutesOf(Type controller)
    {
        var prefixes = controller.GetCustomAttributes<RouteAttribute>(inherit: true).Select(attribute => attribute.Template).ToList();
        if (prefixes.Count == 0)
        {
            prefixes.Add(string.Empty);
        }

        return ActionsOf(controller)
            .SelectMany(ActionTemplates)
            .SelectMany(template => prefixes.Select(prefix => Combine(prefix, template)));
    }

    private static IEnumerable<string?> ActionTemplates(MethodInfo action)
    {
        var templates = action.GetCustomAttributes<HttpMethodAttribute>()
            .Select(attribute => attribute.Template)
            .Concat(action.GetCustomAttributes<RouteAttribute>().Select(attribute => (string?)attribute.Template))
            .ToList();

        return templates.Count == 0 ? [null] : templates;
    }

    private static string Combine(string prefix, string? template)
    {
        if (template is not null && (template.StartsWith('/') || template.StartsWith("~/", StringComparison.Ordinal)))
        {
            return template.TrimStart('~', '/');
        }

        return string.IsNullOrEmpty(template) ? prefix.Trim('/') : $"{prefix.Trim('/')}/{template}".Trim('/');
    }

    [Route("api/admin/unprotected")]
    private sealed class UnprotectedAdminController : ControllerBase
    {
        [HttpGet]
        public IActionResult Get() => Ok();
    }

    [Route("api/admin/misplaced")]
    [Authorize(Policy = Policies.AdminOnly)]
    private sealed class MisplacedAdminController : ControllerBase
    {
        [HttpGet]
        public IActionResult Get() => Ok();
    }
}
