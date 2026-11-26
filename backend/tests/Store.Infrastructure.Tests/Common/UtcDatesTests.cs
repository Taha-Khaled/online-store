using Shouldly;
using Store.Application.Common;

namespace Store.Infrastructure.Tests.Common;

/// <summary>004 research R13: query date-times are compared in UTC.</summary>
public class UtcDatesTests
{
    private static readonly DateTime Utc = new(2026, 11, 26, 10, 30, 0, DateTimeKind.Utc);

    [Fact]
    public void Utc_IsUnchanged()
    {
        var result = UtcDates.Normalize(Utc);

        result.ShouldBe(Utc);
        result!.Value.Kind.ShouldBe(DateTimeKind.Utc);
    }

    [Fact]
    public void Local_IsConvertedToTheSameInstantInUtc()
    {
        var local = Utc.ToLocalTime();

        var result = UtcDates.Normalize(local);

        result.ShouldBe(Utc);
        result!.Value.Kind.ShouldBe(DateTimeKind.Utc);
    }

    [Fact]
    public void Unspecified_IsTakenAsUtc()
    {
        var unspecified = new DateTime(2026, 11, 26, 10, 30, 0, DateTimeKind.Unspecified);

        var result = UtcDates.Normalize(unspecified);

        result.ShouldBe(Utc);
        result!.Value.Kind.ShouldBe(DateTimeKind.Utc);
    }

    [Fact]
    public void Null_StaysNull()
    {
        UtcDates.Normalize(null).ShouldBeNull();
    }
}
