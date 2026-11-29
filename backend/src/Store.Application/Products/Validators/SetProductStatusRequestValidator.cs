using FluentValidation;
using Store.Application.Products.Requests;

namespace Store.Application.Products.Validators;

/// <summary>The status body must say whether the product is active (spec FR-011).</summary>
public sealed class SetProductStatusRequestValidator : AbstractValidator<SetProductStatusRequest>
{
    public SetProductStatusRequestValidator()
    {
        RuleFor(request => request.Active).NotNull();
    }
}
