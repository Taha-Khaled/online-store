using FluentValidation;
using Store.Application.Orders.Requests;
using Store.Domain.Enums;

namespace Store.Application.Orders.Validators;

/// <summary>
/// Admin order list rules (research R11). Runs on the query after its search is trimmed and its dates
/// are normalized to UTC, so the range check compares UTC values.
/// </summary>
public sealed class AdminOrderListQueryValidator : AbstractValidator<AdminOrderListQuery>
{
    public const int MaxPageSize = 100;
    public const int MaxSearchLength = 100;

    public AdminOrderListQueryValidator()
    {
        RuleFor(query => query.Status)
            .IsEnumName(typeof(OrderStatus), caseSensitive: false)
            .WithMessage("Status must be one of: Pending, Confirmed, Shipped, Delivered, Cancelled.");
        RuleFor(query => query.Search)
            .MaximumLength(MaxSearchLength)
            .WithMessage($"Search must be {MaxSearchLength} characters or fewer.");
        RuleFor(query => query.Page).GreaterThanOrEqualTo(1);
        RuleFor(query => query.PageSize).InclusiveBetween(1, MaxPageSize);
        RuleFor(query => query.From)
            .Must((query, from) => from < query.To)
            .When(query => query.From.HasValue && query.To.HasValue)
            .WithMessage("'From' must be earlier than 'To'.");
    }
}
