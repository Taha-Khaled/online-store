using FluentValidation;
using Store.Application.Dashboard.Requests;

namespace Store.Application.Dashboard.Validators;

/// <summary>
/// Dashboard range rules (spec FR-036; research R12), checked on the resolved UTC range: <c>from</c>
/// before <c>to</c> (error on <c>from</c>) and at most <see cref="MaxDays"/> days long (error on <c>to</c>).
/// </summary>
public sealed class DashboardRangeValidator : AbstractValidator<DashboardRange>
{
    public const int MaxDays = 366;

    public DashboardRangeValidator()
    {
        RuleFor(range => range.From)
            .LessThan(range => range.To)
            .WithMessage("'From' must be earlier than 'To'.");
        RuleFor(range => range.To)
            .Must((range, to) => to - range.From <= TimeSpan.FromDays(MaxDays))
            .When(range => range.From < range.To)
            .WithMessage($"The range can be at most {MaxDays} days.");
    }
}
