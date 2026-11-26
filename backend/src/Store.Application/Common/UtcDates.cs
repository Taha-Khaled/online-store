namespace Store.Application.Common;

/// <summary>
/// Normalizes date-times bound from the query string to UTC (004 research R13). Model binding turns
/// a value with an offset (e.g. <c>Z</c>) into server local time; a value without an offset is
/// taken as UTC. All comparisons are then made in UTC (constitution V).
/// </summary>
public static class UtcDates
{
    public static DateTime? Normalize(DateTime? value) => value?.Kind switch
    {
        null => null,
        DateTimeKind.Local => value.Value.ToUniversalTime(),
        DateTimeKind.Unspecified => DateTime.SpecifyKind(value.Value, DateTimeKind.Utc),
        _ => value
    };
}
